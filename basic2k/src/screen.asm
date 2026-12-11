; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; screen.asm -- 2K BASIC: CURSOR, CONSOLE and the graphics.  Behaviour as MZ-1Z001 is seen to do (basic2k/NOTES.md)

GRES	EQU	BWORK+3D0H	; 1: graphics resolution: 0 = 640 x 200 (GH), 1 = 320 x 200 (GN)

; CURSOR x, y   (x < the row's width, y 0-24, else Error 3)
STCURS:	CALL	BYTEARG
	PUSH	AF
	LD	A,(WIDTH)
	LD	B,A
	POP	AF
	CP	B
	JP	NC,ERR3
	PUSH	AF
	LD	C,','
	CALL	EXPECT
	CALL	BYTEARG
	CP	ROWS
	JP	NC,ERR3
	LD	(CSRY),A
	POP	AF
	LD	(CSRX),A
	RET

; CONSOLE [S ys, ye] [, Cn] [, R] [, N] [, GH] [, GN]  (in any order; nothing is fine too).  As MZ-1Z001 / 1Z002 /
;   SB-5520: the comma between them may be left out ("CONSOLEGHC40S0,24", "CONSOLE R N"), one comma at most, one
;   before the first is fine ("CONSOLE ,C40"); after a comma an item must come ("CONSOLE C40," "C40,,R": Error 1)
STCONS:	CALL	GETC
	CP	0DH		; (the line's end)
	RET	Z
	CP	':'
	RET	Z
	CP	','
	JR	NZ,CONS1
	INC	HL
	CALL	GETC
CONS1:	INC	HL
	CP	'S'
	JR	Z,CONSS
	CP	'C'
	JR	Z,CONSC
	CP	'R'
	JR	Z,CONSR
	CP	'N'
	JR	Z,CONSN
	IF	MZ80B
	JP	ERR1		; (SB-5520: no GH / GN)
	ELSE
	CP	'G'
	IF	COLOR
	JP	NZ,CCONS	; M / P (colour.asm)
	ELSE
	JP	NZ,ERR1
	ENDIF
	LD	A,(HL)		; GH / GN
	INC	HL
	LD	B,0
	CP	'H'
	JR	Z,CONSG
	INC	B
	CP	'N'
	JP	NZ,ERR1
CONSG:	LD	A,B
	LD	(GRES),A
	PUSH	HL
	CALL	GINIT
	POP	HL
	JR	CONSX
	ENDIF
CONSR:	LD	A,(PASH)	; reversed: port A bit 4 = 0
	AND	0EFH
	JR	CONSRN
CONSN:	LD	A,(PASH)
	OR	10H
CONSRN:	LD	(PASH),A
	OUT	(PPIA),A
	JR	CONSX
	IF	MZ80B
	ELSE
	DS	00B1H-$		; 00B1h: the monitor's entry ("*" and its commands).  A file made for MZ-1Z001's monitor may name it as its
	JP	STMON		;   start address (MON's L jumps there when the body is in: JIKEN's machine code), so it must be here
	ENDIF
CONSS:	CALL	BYTEARG		; S ys, ye: ys + 2 <= ye <= 24
	PUSH	AF
	LD	C,','
	CALL	EXPECT
	CALL	BYTEARG
	CP	ROWS
	JP	NC,ERR3
	LD	C,A
	POP	AF
	LD	B,A
	ADD	A,2
	CP	C
	JR	Z,CONSS1
	JP	NC,ERR3
CONSS1:	LD	A,B
	LD	(SCTOP),A
	LD	A,C
	LD	(SCBOT),A
	CALL	CLSA
	JR	CONSX
CONSC:	CALL	BYTEARG		; Cn: 40 or 80 characters a row; the whole screen is cleared, graphics not shown
	CP	40
	JR	Z,CONSC1
	CP	80
	JP	NZ,ERR3
CONSC1:	LD	(WIDTH),A
	CP	80
	LD	A,(E8SH)
	RES	5,A
	JR	NZ,CONSC2
	SET	5,A
CONSC2:	LD	(E8SH),A
	OUT	(PIOA),A
	XOR	A
	LD	(GSHOW),A
	IF	MZ80B
	CALL	GSETF4
	ELSE
	OUT	(0F6H),A
	ENDIF
	CALL	CLS
CONSX:	JP	STCONS		; the next item, after a comma or not
; graph.asm -- 2K BASIC: graphics (GRAPH, SET, RESET, LINE, BLINE, POSITION, PATTERN, POINT, POSH, POSV).
;   Behaviour as MZ-1Z001 is seen to do (basic2k/NOTES.md).  G-RAM: page n = plane n (F7h = n to reach it at C000h,
;   80 bytes a row, bit 0 = the leftmost dot); F6h bit n-1 = page n shown.  GN: a dot is 2 dots wide.

GSHOW	EQU	BWORK+3D1H	; 1: the pages shown (F6h)
GIN	EQU	BWORK+3D2H	; 1: the input page (1-3)
POSH	EQU	BWORK+3D3H	; 2: the position pointer
POSV	EQU	BWORK+3D5H	; 2
	IF	MZ80B
GRAMV	EQU	0E000H		; (MZ-80B: 40 bytes a row, a bit a dot; F4h bit 0 = the input page, bits 1-2 = shown)
	ELSE
GRAMV	EQU	0C000H
	ENDIF

; the G-RAM window (the input page at C000h-FE7Fh) is opened and closed in place: no CALL, PUSH or POP while it is
;   open, as the stack (FExxh) is behind it

; fill the input page with A
GFILL:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	C,A
	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed: the stack is behind it)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
	LD	HL,GRAMV
	LD	(HL),C
	LD	DE,GRAMV+1
	IF	COLOR
	LD	BC,16384-1	; (MZ-1Z002: all of C000h-FFFFh)
	ELSE
	IF	MZ80B
	LD	BC,8192-1	; (SB-5520: all 8 KB)
	ELSE
	LD	BC,16000-1
	ENDIF
	ENDIF
	LDIR
	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	POP	BC
	POP	DE
	POP	HL
	RET

; CONSOLE GH / GN: all pages cleared, input page 1, none shown, the position pointer 0, 0
	IF	COLOR
GINIT:	JP	CGINIT		; (colour.asm)
	ELSE
	IF	MZ80B
; F4h = the pages shown (GSHOW) x 2 + the input page (GIN) - 1.  Keeps all but AF
GSETF4:	PUSH	BC
	LD	A,(GIN)
	DEC	A
	LD	B,A
	LD	A,(GSHOW)
	ADD	A,A
	OR	B
	OUT	(0F4H),A
	POP	BC
	RET
	ELSE
GINIT:	LD	B,3
GINIT1:	LD	A,B
	OUT	(0F7H),A
	XOR	A
	CALL	GFILL
	DJNZ	GINIT1
	LD	A,1
	LD	(GIN),A
	OUT	(0F7H),A
	XOR	A
	LD	(GSHOW),A
	OUT	(0F6H),A
	LD	HL,0
	LD	(POSH),HL
	LD	(POSV),HL
	RET
	ENDIF
	ENDIF

LX1	EQU	BWORK+3D8H	; 2: LINE: the segment's points
LY1	EQU	BWORK+3DAH	; 2
LX2	EQU	BWORK+3DCH	; 2
LY2	EQU	BWORK+3DEH	; 2
LDX	EQU	BWORK+3E0H	; 2: the major / minor lengths
LDY	EQU	BWORK+3E2H	; 2
LERR	EQU	BWORK+3E4H	; 2
LSTEP	EQU	BWORK+3E6H	; 1: the minor axis' step: 1 / FFh
LMODE	EQU	BWORK+3E7H	; 1: 1 set (LINE), 0 reset (BLINE); PATTERN / SET too
PN	EQU	BWORK+3E8H	; 1: PATTERN: the rows a column (signed)
PCNT	EQU	BWORK+3E9H	; 1
PY0	EQU	BWORK+3EAH	; 2
PSTR	EQU	BWORK+3ECH	; 2
PLEN	EQU	BWORK+3EEH	; 1

; x, y -> DE = x, BC = y (0-65535 each)
GETXY:	CALL	ADDRARG
	PUSH	DE
	LD	C,','
	CALL	EXPECT
	CALL	ADDRARG
	LD	B,D
	LD	C,E
	POP	DE
	RET

; the place of dot (DE = x, BC = y) in the input page: HL = the address in the window, A = the mask.
;   CY = 1 when the dot is outside the screen (320 x 200 for GN, 640 x 200 for GH).  Keeps BC, DE
GADDR:	LD	A,B
	OR	A
	SCF
	RET	NZ
	LD	A,C
	CP	200
	CCF
	RET	C
	PUSH	DE
	IF	MZ80B
	LD	HL,319
	ELSE
	LD	A,(GRES)
	OR	A
	LD	HL,639
	JR	Z,GADR1
	LD	HL,319
	ENDIF
GADR1:	OR	A
	SBC	HL,DE
	CALL	NC,GADRC	; (CY = 1: outside)
GADRX:	POP	DE
	RET
GADRC:
	IF	MZ80B
	ELSE
	LD	A,(GRES)
	OR	A
	JR	Z,GADR2
	EX	DE,HL		; GN: 2 dots a dot
	ADD	HL,HL
	EX	DE,HL
	ENDIF
GADR2:	LD	A,E
	AND	7
	PUSH	AF
	SRL	D		; DE = the byte in the row
	RR	E
	SRL	D
	RR	E
	SRL	D
	RR	E
	LD	H,0
	LD	L,C
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	IF	MZ80B		; y x 8 (+ y x 32 = y x 40)
	ELSE
	ADD	HL,HL		; y x 16
	ENDIF
	ADD	HL,DE
	PUSH	HL
	LD	H,0
	LD	L,C
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	IF	MZ80B		; y x 32
	ELSE
	ADD	HL,HL		; y x 64
	ENDIF
	POP	DE
	ADD	HL,DE
	LD	DE,GRAMV
	ADD	HL,DE
	POP	AF		; the bit
	LD	E,1
	JR	Z,GADR4
GADR3:	SLA	E
	DEC	A
	JR	NZ,GADR3
GADR4:
	IF	MZ80B
	LD	A,E
	OR	A		; (CY = 0)
	RET
	ELSE
	LD	A,(GRES)
	OR	A
	LD	A,E
	RET	Z		; (CY = 0)
	LD	A,E		; GN: two bits
	ADD	A,A
	OR	E
	RET			; (CY = 0 from the OR)
	ENDIF

; set (LMODE = 1) / reset dot DE = x, BC = y (outside the screen: nothing).  Keeps all but AF
	IF	COLOR
PLOT:	JP	CPLOT		; (colour.asm)
PLOTP:	JP	CPLOTP
	ELSE
PLOTP:	PUSH	HL		; PATTERN's dot (GADDRP)
	CALL	GADDRP
	JR	PLOT0
PLOT:	PUSH	HL
	CALL	GADDR
PLOT0:	JR	C,PLOTX
	PUSH	BC
	LD	B,A
	LD	A,(LMODE)
	LD	C,A
	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed: the stack is behind it)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
	LD	A,C
	OR	A
	LD	A,B
	JR	Z,PLOT1
	OR	(HL)
	JR	PLOT2
PLOT1:	CPL
	AND	(HL)
PLOT2:	LD	(HL),A
	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	POP	BC
PLOTX:	POP	HL
	RET
	ENDIF

; GRAPH [In] [, On...] [, C] [, F]
	IF	COLOR
STGRPH:	JP	CGRPH		; (colour.asm)
	ELSE
STGRPH:	CALL	SKCOM		; (a comma first: GRAPH ,I1)
GRPHE:	CALL	GETC		; (the line's end; a ':' only after an item: GRAPH I1: but not GRAPH: or GRAPH I1,:)
	OR	A
	RET	Z
	CP	0DH
	RET	Z
GRPH1:	INC	HL
	CP	'I'
	JR	Z,GRPHI
	CP	'O'
	JR	Z,GRPHO
	CP	'C'
	JR	Z,GRPHC
	CP	'F'
	JP	NZ,ERR1
	LD	A,0FFH		; F: fill
	JR	GRPHC1
GRPHC:	XOR	A		; C: clear
GRPHC1:	CALL	GFILL
	JR	GRPHX
GRPHI:	CALL	GETC		; In: n = 0-3 (0: none)
	SUB	'0'
	JP	C,ERR3
	IF	MZ80B
	JP	Z,ERR3		; (SB-5520: 1-2)
	CP	3
	ELSE
	CP	4
	ENDIF
	JP	NC,ERR3
	INC	HL
	LD	(GIN),A
	IF	MZ80B
	CALL	GSETF4
	ELSE
	OUT	(0F7H),A
	ENDIF
	JR	GRPHX
GRPHO:	LD	C,0		; On...: the pages shown (digits 0-3, spaces between them fine)
GRPHO1:	CALL	GETC
	SUB	'0'
	JR	C,GRPHO3
	CP	10
	JR	NC,GRPHO3
	IF	MZ80B
	CP	3		; (SB-5520: 0-2)
	ELSE
	CP	4
	ENDIF
	JP	NC,ERR3
	INC	HL
	OR	A
	JR	Z,GRPHO1
	LD	B,A
	LD	A,1
GRPHO2:	DEC	B
	JR	Z,GRPHO4
	ADD	A,A
	JR	GRPHO2
GRPHO4:	OR	C
	LD	C,A
	JR	GRPHO1
GRPHO3:	LD	A,C
	LD	(GSHOW),A
	IF	MZ80B
	CALL	GSETF4
	ELSE
	OUT	(0F6H),A
	ENDIF
GRPHX:	CALL	SKCOM		; the comma between the items may be left out (GRAPH CI1O1 as GRAPH C,I1,O1; also a comma at the end)
	JR	Z,GRPHE
	CP	':'
	RET	Z
	JR	GRPHE
	ENDIF

; SET x, y / RESET x, y: the position pointer moves there too
STSET:	LD	A,1
	JR	STSET1
STRSET:	XOR	A
STSET1:	LD	(LMODE),A
	CALL	GETXY
	LD	(POSH),DE
	LD	(POSV),BC
	JP	PLOT

; POSITION x, y (inside the screen, else Error 3)
STPOS:	CALL	GETXY
	PUSH	HL
	CALL	GADDR
	POP	HL
	JP	C,ERR3
	LD	(POSH),DE
	LD	(POSV),BC
	RET

