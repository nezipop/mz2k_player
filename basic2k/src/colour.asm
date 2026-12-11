; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; colour.asm -- 2K COLOR BASIC: MZ-1Z002's colour statements (COLOR, CCOLOR, the [m, Wa] of SET / RESET / LINE /
;   BLINE / PATTERN, GRAPH by colours, CONSOLE M / P).  Included only when COLOR = 1.  Behaviour as MZ-1Z002 is seen
;   to do (basic2k/NOTES.md, "MZ-1Z002").  Colours: 1 blue (page 1), 2 red (page 2), 4 green (page 3).

GCOL	EQU	BWORK+1ECH	; 1: COLOR's colour (0-7)
GWM	EQU	BWORK+1EDH	; 1: COLOR's W (0: over, 1: on top)
DCOL	EQU	BWORK+1EEH	; 1: this statement's colour
DWM	EQU	BWORK+1EFH	; 1: this statement's W
PATF	EQU	BWORK+1F0H	; 1: 1 = PATTERN (its 0 bits clear)
CF5	EQU	BWORK+1F1H	; 1: what F5h holds (text colour, bit 3: graphics in front)

; Z = 1 at the statement's end (0Dh, ':' or 00h); A = the character
ENDQ:	CALL	GETC
	CP	0DH
	RET	Z
	CP	':'
	RET	Z
	OR	A
	RET
; '@' next: Z = 1 and passed
ISAT:	CALL	GETC
	CP	'@'
	RET	NZ
	INC	HL
	RET
; a colour 0-7 -> A
COLARG:	CALL	BYTEARG
	CP	8
	RET	C
	JP	ERR3

; COLOR [@] [m] [, On] [, Wa]: @ = graphics in front (F5h bit 3); m the colour; On the pages shown; Wa
STCOL:	CALL	ISAT
	JR	NZ,STCOL1
	LD	A,(CF5)
	OR	8
	LD	(CF5),A
	OUT	(0F5H),A
STCOL1:	CALL	ENDQ
	RET	Z
	CP	','
	JR	Z,STCOL2
	CALL	COLARG
	LD	(GCOL),A
STCOL2:	CALL	GETC		; then [, [On] [, Wa]] in this order
	CP	','
	RET	NZ
	INC	HL
	CALL	GETC
	CP	'O'
	JR	NZ,STCOL3
	INC	HL
	CALL	COLARG
	CALL	SETSHW
	CALL	GETC
	CP	','
	RET	NZ
	JR	STCOL4
STCOL3:	CP	','
	JP	NZ,ERR1
STCOL4:	INC	HL
	LD	C,'W'
	CALL	EXPECT
	CALL	BYTEARG
	CP	2
	JP	NC,ERR3
	LD	(GWM),A
	RET
; the pages shown = A (bits 0-2), F6h bit 3 (CONSOLE P) kept
SETSHW:	LD	B,A
	LD	A,(GSHOW)
	AND	8
	OR	B
SETSH1:	LD	(GSHOW),A
	OUT	(0F6H),A
	RET

; CCOLOR [@] [m] [, n]: @ = text in front; m the text's colour; n the background's
STCCOL:	LD	A,(CF5)
	LD	B,A
	CALL	ISAT
	JR	NZ,STCC1
	RES	3,B
STCC1:	LD	A,B
	LD	(CF5),A
	OUT	(0F5H),A
	CALL	ENDQ
	RET	Z
	CP	','
	JR	Z,STCC2
	CALL	COLARG
	LD	B,A
	LD	A,(CF5)
	AND	0F8H
	OR	B
	LD	(CF5),A
	OUT	(0F5H),A
	CALL	GETC
	CP	','
	RET	NZ
STCC2:	INC	HL
	CALL	COLARG
	OUT	(0F4H),A
	RET

; CONSOLE M / P (from STCONS): the colour graphics on the white screen too / not
CCONS:	CP	'M'
	JR	Z,CCONSM
	CP	'P'
	JP	NZ,ERR1
	LD	A,(GSHOW)
	OR	8
	JR	CCONS1
CCONSM:	LD	A,(GSHOW)
	AND	7
CCONS1:	CALL	SETSH1
	JP	CONSX

; [m, Wa] before the points (both may go; "[, Wa]" keeps the colour): this statement's colour and W
PENARG:	LD	A,(GCOL)
	LD	(DCOL),A
	LD	A,(GWM)
	LD	(DWM),A
	XOR	A
	LD	(PATF),A
	CALL	GETC
	CP	'['
	RET	NZ
	INC	HL
	CALL	GETC
	CP	','
	JR	Z,PEN2
	CALL	COLARG
	LD	(DCOL),A
	CALL	GETC
	CP	']'
	JR	Z,PEN9
	CP	','
	JP	NZ,ERR1
PEN2:	INC	HL
	LD	C,'W'
	CALL	EXPECT
	CALL	BYTEARG
	CP	2
	JP	NC,ERR3
	LD	(DWM),A
PEN9:	LD	C,']'
	JP	EXPECT

CSET:	CALL	PENARG
	JP	STSET
CRSET:	CALL	PENARG
	JP	STRSET
CLINE:	CALL	PENARG
	JP	STLINE
CBLIN:	CALL	PENARG
	JP	STBLIN
CPAT:	CALL	PENARG
	LD	A,1
	LD	(PATF),A
	JP	STPAT

; a dot (DE = x, BC = y) in this statement's colour: LMODE 1 = set (W0: the colour over the dot, W1: its pages put
;   on); 0 = reset (W0: the colour's opposite over the dot, W1: its pages taken off); PATTERN's 0 bits: W0 black, W1
;   the colour's pages taken off.  The pages written in turn 1, 2, 3 (F7h is left at the last).  Keeps all but AF
CPLOTP:	PUSH	HL		; PATTERN's dot (GADDRP)
	CALL	GADDRP
	JR	CPL0
CPLOT:	PUSH	HL
	CALL	GADDR
CPL0:	JR	C,CPLX
	PUSH	BC
	PUSH	DE
	LD	B,A		; the dot's bits
	CALL	PENMSK
CPLG:	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed: the stack is behind it)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
	LD	C,1
CPL1:	SRL	D
	JR	C,CPLS
	SRL	E
	JR	NC,CPLN
	LD	A,C
	OUT	(0F7H),A
	LD	A,B
	CPL
	AND	(HL)
	LD	(HL),A
	JR	CPLN
CPLS:	SRL	E
	LD	A,C
	OUT	(0F7H),A
	LD	A,B
	OR	(HL)
	LD	(HL),A
CPLN:	INC	C
	LD	A,C
	CP	4
	JR	C,CPL1
	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	POP	DE
	POP	BC
CPLX:	POP	HL
	RET

; LMODE, PATF, DCOL, DWM -> D = the pages to set, E = the pages to clear (bit 0 = page 1).  Uses A, C
PENMSK:	LD	A,(DCOL)
	LD	C,A
	LD	A,(DWM)
	OR	A		; NZ: W1
	LD	A,(LMODE)
	JR	Z,PENM0
	OR	A		; W1: set -> D = c; reset -> E = c
	LD	D,C
	LD	E,0
	RET	NZ
	LD	D,0
	LD	E,C
	RET
PENM0:	LD	E,7
	LD	D,0
	OR	A
	JR	Z,PENMR
	LD	D,C		; W0 set: D = c, E = the others
	LD	A,C
	CPL
	AND	E
	LD	E,A
	RET
PENMR:	LD	A,(PATF)
	OR	A
	RET	NZ		; PATTERN's 0 bit: all pages cleared
	LD	E,C		; W0 reset: the opposite colour over the dot
	LD	A,C
	CPL
	AND	7
	LD	D,A
	RET

; GRAPH [In] [, On...] [, C[m]] [, F[m]]: In = the colour of page n (0: none; F7h = the colour); On... the pages
;   shown (digits 0-3; CONSOLE P kept); C / F clear / fill the pages of colour m (no m: COLOR's)
CGRPH:	CALL	GETC		; (an item is needed: GRAPH alone is Error 1, as MZ-1Z002)
CGR1:	INC	HL
	CP	'I'
	JR	Z,CGRI
	CP	'O'
	JR	Z,CGRO
	LD	B,0
	CP	'C'
	JR	Z,CGRCF
	CP	'F'
	JP	NZ,ERR1
	DEC	B		; F: fill
CGRCF:	LD	A,(GCOL)
	LD	C,A
	CALL	ENDQ
	JR	Z,CGRCF1
	CP	','
	JR	Z,CGRCF1
	PUSH	BC
	CALL	COLARG
	POP	BC
	LD	C,A
CGRCF1:	LD	D,1
CGRCF2:	SRL	C
	JR	NC,CGRCF3
	LD	A,D
	OUT	(0F7H),A
	LD	A,B
	CALL	GFILL
CGRCF3:	INC	D
	LD	A,D
	CP	4
	JR	C,CGRCF2
	JR	CGRX
CGRI:	CALL	GETC
	SUB	'0'
	JP	C,ERR3
	CP	4
	JP	NC,ERR3
	INC	HL
	OR	A
	JR	Z,CGRI2
	LD	B,A
	LD	A,1
CGRI1:	DEC	B
	JR	Z,CGRI2
	ADD	A,A
	JR	CGRI1
CGRI2:	LD	(GCOL),A
	OUT	(0F7H),A
	JR	CGRX
CGRO:	LD	C,0
CGRO1:	CALL	GETC
	SUB	'0'
	JR	C,CGRO3
	CP	10
	JR	NC,CGRO3
	CP	4
	JP	NC,ERR3
	INC	HL
	OR	A
	JR	Z,CGRO1
	LD	B,A
	LD	A,1
CGRO2:	DEC	B
	JR	Z,CGRO4
	ADD	A,A
	JR	CGRO2
CGRO4:	OR	C
	LD	C,A
	JR	CGRO1
CGRO3:	LD	A,C
	CALL	SETSHW
CGRX:	CALL	SKCOM
	RET	NZ
	CALL	GETC
	JP	CGR1

; CONSOLE GH / GN: all pages cleared (1, 2, 3: F7h left at 3), none shown, CONSOLE M, the position pointer 0, 0;
;   COLOR's colour and W kept
CGINIT:	LD	B,1
CGINI1:	LD	A,B
	OUT	(0F7H),A
	XOR	A
	CALL	GFILL
	INC	B
	LD	A,B
	CP	4
	JR	C,CGINI1
	XOR	A
	CALL	SETSH1
	LD	HL,0
	LD	(POSH),HL
	LD	(POSV),HL
	RET

; BOX, PAINT and CIRCLE keep what they read (while expressions are worked out) outside the value stack VSTK;
;   what they use only while drawing ([in VSTK]) is in VSTK, which no expression uses then
BX1	EQU	BWORK+1A8H	; 2: BOX's corners
BY1	EQU	BWORK+1AAH	; 2
BX2	EQU	BWORK+1ACH	; 2
BY2	EQU	BWORK+1F2H	; 2
BFC	EQU	BWORK+1AEH	; 1: the colour to fill with (FFh: none)
BKEEP	EQU	BWORK+1AFH	; 1: 1 = the position pointer left as it was ("F" with no colour, as MZ-1Z002)
SADR	EQU	BWORK+250H	; 2: SPAN: the first byte [in VSTK]
SFM	EQU	BWORK+252H	; 1: its bits [in VSTK]
SLM	EQU	BWORK+253H	; 1: the last byte's bits [in VSTK]
SN	EQU	BWORK+254H	; 1: bytes after the first [in VSTK]
SPS	EQU	BWORK+255H	; 1: the pages to set / clear [in VSTK]
SPC	EQU	BWORK+256H	; 1: [in VSTK]

; x, y inside the screen (else Error 3) -> DE = x, BC = y
GETXYS:	CALL	GETXY
	PUSH	HL
	CALL	GADDR
	POP	HL
	JP	C,ERR3
	RET

; a row of dots: x from DE to HL (DE <= HL, both on the screen), y = C, as a dot of this statement (PENMSK)
SPAN:	PUSH	BC
	PUSH	DE
	PUSH	HL
	LD	A,(GRES)
	OR	A
	JR	Z,SPAN1
	EX	DE,HL		; GN: 2 dots a dot
	ADD	HL,HL
	EX	DE,HL
	ADD	HL,HL
	INC	HL
SPAN1:	LD	A,E		; the first byte's bits: from its dot up (bit 0 = the leftmost)
	AND	7
	LD	B,A
	LD	A,0FFH
	JR	Z,SPAN3
SPAN2:	ADD	A,A
	DJNZ	SPAN2
SPAN3:	LD	(SFM),A
	LD	A,L		; the last byte's bits: up to its dot
	AND	7
	CPL
	ADD	A,8		; 7 - (x and 7)
	LD	B,A
	LD	A,0FFH
	JR	Z,SPAN5
SPAN4:	SRL	A
	DJNZ	SPAN4
SPAN5:	LD	(SLM),A
	SRL	D		; bytes
	RR	E
	SRL	D
	RR	E
	SRL	D
	RR	E
	SRL	H
	RR	L
	SRL	H
	RR	L
	SRL	H
	RR	L
	LD	A,L
	SUB	E
	LD	(SN),A
	JR	NZ,SPAN6
	LD	A,(SLM)		; one byte: both ends in it
	LD	B,A
	LD	A,(SFM)
	AND	B
	LD	(SFM),A
SPAN6:	LD	B,0		; the address: y x 80 + the byte
	LD	H,B
	LD	L,C
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,BC		; y x 5
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL		; y x 80
	ADD	HL,DE
	LD	DE,GRAMV
	ADD	HL,DE
	LD	(SADR),HL
	CALL	PENMSK
	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed: the stack is behind it)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
	LD	C,1
SPN1:	SRL	D
	JR	C,SPNS
	SRL	E
	JR	NC,SPNN
	LD	A,C		; clear
	OUT	(0F7H),A
	LD	HL,(SADR)
	LD	A,(SN)
	LD	B,A
	LD	A,(SFM)
	CPL
	AND	(HL)
	LD	(HL),A
	LD	A,B
	OR	A
	JR	Z,SPNN
	DEC	B
	JR	Z,SPNC2
SPNC1:	INC	HL
	LD	(HL),0
	DJNZ	SPNC1
SPNC2:	INC	HL
	LD	A,(SLM)
	CPL
	AND	(HL)
	LD	(HL),A
	JR	SPNN
SPNS:	SRL	E		; set
	LD	A,C
	OUT	(0F7H),A
	LD	HL,(SADR)
	LD	A,(SN)
	LD	B,A
	LD	A,(SFM)
	OR	(HL)
	LD	(HL),A
	LD	A,B
	OR	A
	JR	Z,SPNN
	DEC	B
	JR	Z,SPNS2
SPNS1:	INC	HL
	LD	(HL),0FFH
	DJNZ	SPNS1
SPNS2:	INC	HL
	LD	A,(SLM)
	OR	(HL)
	LD	(HL),A
SPNN:	INC	C
	LD	A,C
	CP	4
	JR	C,SPN1
	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	POP	HL
	POP	DE
	POP	BC
	RET

; BOX [m, Wa] x1, y1, x2, y2 [, F[n]]: the corners on the screen (else Error 3); F: the box filled with n (no n:
;   the box's colour) first, the edge drawn on it; the position pointer to the top left corner (not with "F" alone)
STBOX:	CALL	PENARG
	CALL	GETXYS
	LD	(BX1),DE
	LD	(BY1),BC
	LD	C,','
	CALL	EXPECT
	CALL	GETXYS
	LD	(BX2),DE
	LD	(BY2),BC
	LD	A,0FFH
	LD	(BFC),A
	XOR	A
	LD	(BKEEP),A
	CALL	GETC
	CP	','
	JR	NZ,BOX2
	INC	HL
	LD	C,'F'
	CALL	EXPECT
	CALL	ENDQ
	LD	A,(DCOL)	; (no colour: the box's)
	CALL	NZ,COLARG
	LD	(BFC),A
	LD	B,A		; filled in the box's own colour: only the fill, the pointer left (as MZ-1Z002)
	LD	A,(DCOL)
	CP	B
	JR	NZ,BOX2
	LD	A,1
	LD	(BKEEP),A
BOX2:	PUSH	HL
	LD	HL,(BX2)	; x1 <= x2, y1 <= y2
	LD	DE,(BX1)
	OR	A
	SBC	HL,DE
	JR	NC,BOX3
	LD	HL,(BX2)
	LD	(BX1),HL
	LD	(BX2),DE
BOX3:	LD	HL,(BY2)
	LD	DE,(BY1)
	OR	A
	SBC	HL,DE
	JR	NC,BOX4
	LD	HL,(BY2)
	LD	(BY1),HL
	LD	(BY2),DE
BOX4:	LD	A,(BKEEP)
	OR	A
	JR	NZ,BOX5
	LD	HL,(BX1)
	LD	(POSH),HL
	LD	HL,(BY1)
	LD	(POSV),HL
BOX5:	LD	A,1
	LD	(LMODE),A
	LD	A,(BFC)
	CP	0FFH
	JR	Z,BOX7
	LD	B,A		; filled
	LD	A,(DCOL)
	PUSH	AF
	LD	A,B
	LD	(DCOL),A
	CALL	BRWAIT	; (the wait a row: MZ-1Z002's rows take longer when narrow)
	LD	(BDLY),A
	LD	A,(BY1)
	LD	C,A
BOX6:	LD	DE,(BX1)
	LD	HL,(BX2)
	CALL	SPAN
	LD	A,(BDLY)
	OR	A
	LD	HL,1
	CALL	NZ,BDELAY
	LD	A,(BY2)
	CP	C
	JR	Z,BOX6A
	INC	C
	JR	BOX6
BOX6A:
	POP	AF
	LD	(DCOL),A
BOX7:	LD	A,(BKEEP)
	OR	A
	JR	NZ,BOX9
	LD	DE,(BX1)	; the edge
	LD	HL,(BX2)
	LD	A,(BY1)
	LD	C,A
	CALL	SPAN
	LD	A,(BY2)
	LD	C,A
	CALL	SPAN
	LD	HL,(BX2)	; MZ-1Z002 draws the edge a dot at a time: about 1780 T a dot (W1: 1340 T), measured.
	LD	DE,(BX1)	;  The top and bottom (2 x (width + 1) dots, and the 4 corners of the sides) wait so long
	OR	A
	SBC	HL,DE
	INC	HL
	ADD	HL,HL
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	LD	A,(DWM)
	OR	A
	LD	A,BDH0
	JR	Z,BOX7A
	LD	A,BDH1
BOX7A:	CALL	BDELAY
	LD	A,(BY1)
	LD	C,A
BOX8:	INC	C
	LD	A,(BY2)
	CP	C
	JR	Z,BOX9
	JR	C,BOX9
	LD	B,0
	LD	DE,(BX1)
	CALL	PLOT
	LD	DE,(BX2)
	CALL	PLOT
	LD	A,(DWM)		; the sides' dots: the rest of a dot's time after 2K's own PLOT
	OR	A
	LD	A,BDV0
	JR	Z,BOX8A
	LD	A,BDV1
BOX8A:	LD	HL,1
	CALL	BDELAY
	JR	BOX8
BOX9:	POP	HL
	RET
; wait HL x (13 x A + 25) T (A, HL > 0).  Keeps BC, DE
BDELAY:	PUSH	BC
	LD	C,A
BDEL1:	LD	B,C
BDEL2:	DJNZ	BDEL2
	DEC	HL
	LD	A,H
	OR	L
	JR	NZ,BDEL1
	POP	BC
	RET
; BOX F's wait a row (DJNZ loops): MZ-1Z002 about 3400 T + 31 T a GN dot (the bytes: a GH dot half), 2K about
;   1240 T + 39 T: 166 - 5/8 x the width in GN dots (none when below 0)
BRWAIT:	LD	HL,(BX2)
	LD	DE,(BX1)
	OR	A
	SBC	HL,DE
	LD	A,(GRES)
	OR	A
	JR	NZ,BRW1
	SRL	H
	RR	L
BRW1:	LD	D,H		; HL x 5 / 8
	LD	E,L
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,DE
	SRL	H
	RR	L
	SRL	H
	RR	L
	SRL	H
	RR	L
	EX	DE,HL
	LD	HL,166
	OR	A
	SBC	HL,DE
	LD	A,0
	RET	C
	LD	A,L
	RET
BDH0	EQU	135		; the edge waits (BDELAY): a top / bottom dot W0, W1; a row of the sides W0, W1
BDH1	EQU	101
BDV0	EQU	64
BDV1	EQU	38

PBLK	EQU	BWORK+1F4H	; 1: PAINT: the colours it stops at (bit n = colour n)
PSP	EQU	BWORK+257H	; 2: its seeds (x 2, y 1) from the arrays' end up [in VSTK]
PXL	EQU	BWORK+259H	; 2: the row being filled [in VSTK]
PXR	EQU	BWORK+25BH	; 2: [in VSTK]
PY	EQU	BWORK+25DH	; 1: [in VSTK]
PXMAX	EQU	BWORK+25EH	; 2: 319 / 639 [in VSTK]
PRUN	EQU	BWORK+260H	; 1: [in VSTK]
FQY	EQU	BWORK+261H	; 1: FILLQ: the row last (FFh: none) [in VSTK]
FQB	EQU	BWORK+262H	; 2: its address [in VSTK]
FQA	EQU	BWORK+264H	; 2: the byte FILLQ read last (0: none) [in VSTK]
FQK	EQU	BWORK+266H	; 1: its dots of the colours PAINT stops at [in VSTK]
FQP	EQU	BWORK+267H	; 6: its pages 1-3 and their complements [in VSTK]
BDLY	EQU	BWORK+26DH	; 1: BOX F: the wait a row [in VSTK]
PGN	EQU	BWORK+26EH	; 1: PAINT: GRES before it (1 = GN) [in VSTK]

PDGN	EQU	75		; (no longer used: GN is worked a dot of the 640 at a time, like GH)
;  PAINT's waits (DJNZ loops): a dot of the 640 (PDGH), and a row in GN (PDROW)
PDGH	EQU	17
PDROW	EQU	141
; PAINT [m, Wa] x, y [, b1 ... b7]: from x, y the dots joined to it up, down, left and right that are not of the
;   boundary colours b and not of colour m become m (W is not used: always over).  The position pointer stays
STPNT:	CALL	PENARG
	CALL	GETXYS
	PUSH	DE
	PUSH	BC
	LD	A,(DCOL)
	CALL	BITOF
	LD	(PBLK),A
	LD	B,0
PNT1:	CALL	GETC
	CP	','
	JR	NZ,PNT2
	INC	HL
	LD	A,B
	CP	7
	JP	NC,ERR1
	PUSH	BC
	CALL	COLARG
	CALL	BITOF
	LD	B,A
	LD	A,(PBLK)
	OR	B
	LD	(PBLK),A
	POP	BC
	INC	B
	JR	PNT1
PNT2:	POP	BC
	POP	DE
	PUSH	HL
	LD	A,1
	LD	(LMODE),A
	XOR	A
	LD	(DWM),A
	LD	(PATF),A
	LD	A,(GRES)	; MZ-1Z002 fills one dot of the 640 across at a time, in GN too (a GN dot is two of them, which
	LD	(PGN),A		;  may be of two colours): GN is worked as GH from the dot's left one, GRES back at the end
	OR	A
	JR	Z,PNT3
	EX	DE,HL
	ADD	HL,HL
	EX	DE,HL
	XOR	A
	LD	(GRES),A
PNT3:	LD	HL,639
	LD	(PXMAX),HL
	LD	A,0FFH
	LD	(FQY),A
	LD	HL,0
	LD	(FQA),HL
	LD	HL,(ARYEND)
	LD	(PSP),HL
	CALL	PUSHS
PLOOP:	CALL	POPS
	JR	C,PDONE
	CALL	FILLQ
	JR	NZ,PLOOP
	PUSH	DE		; to the left
PL1:	LD	A,D
	OR	E
	JR	Z,PL2
	DEC	DE
	CALL	FILLQ
	JR	Z,PL1
	INC	DE
PL2:	LD	(PXL),DE
	POP	DE
PR1:	LD	HL,(PXMAX)	; to the right
	OR	A
	SBC	HL,DE
	JR	Z,PR2
	INC	DE
	CALL	FILLQ
	JR	Z,PR1
	DEC	DE
PR2:	LD	(PXR),DE
	LD	A,C
	LD	(PY),A
	LD	DE,(PXL)
	LD	HL,(PXR)
	CALL	SPAN
	LD	HL,0		; (the row changed: what FILLQ kept is old)
	LD	(FQA),HL
	LD	HL,(PXR)	; as long as MZ-1Z002 takes: a row about 6000 T + 2708 T a GN dot (1354 T a GH dot,
	LD	DE,(PXL)	;  the same bytes), measured; 2K's own work is less, so it waits the rest
	OR	A
	SBC	HL,DE
	INC	HL
	LD	A,(PGN)
	OR	A
	LD	C,PDGH
	JR	Z,PDL1
	LD	B,PDROW
PDL0:	DJNZ	PDL0
PDL1:	LD	B,C
PDL2:	DJNZ	PDL2
	DEC	HL
	LD	A,H
	OR	L
	JR	NZ,PDL1
	LD	A,(PY)		; the rows above and below: a seed for each run of dots to fill
	OR	A
	JR	Z,PL3
	DEC	A
	LD	C,A
	CALL	PSCAN
PL3:	LD	A,(PY)
	CP	199
	JR	NC,PLOOP
	INC	A
	LD	C,A
	CALL	PSCAN
	JR	PLOOP
PDONE:	LD	A,(PGN)
	LD	(GRES),A
	POP	HL
	RET
PSCAN:	LD	DE,(PXL)	; (within a byte the answer FILLQ kept is used: the dot's bit(s) in B move along)
	XOR	A
	LD	(PRUN),A
	CALL	FILLQ		; the byte of the first dot (FQK)
	LD	A,(GRES)
	OR	A
	LD	A,E
	JR	Z,PSH
	AND	3		; GN: 03h << 2 x (x mod 4)
	LD	B,3
	JR	PSM
PSH:	AND	7		; GH: 01h << (x mod 8)
	LD	B,1
PSM:	JR	Z,PS1
PSM1:	RLC	B
	DEC	A
	JR	NZ,PSM1
	LD	A,(GRES)
	OR	A
	JR	Z,PS1
	LD	A,E
	AND	3
PSM2:	RLC	B		; (GN: two places a dot)
	DEC	A
	JR	NZ,PSM2
PS1:	LD	A,(FQK)
	AND	B
	JR	NZ,PS2
	LD	A,(PRUN)	; a dot to fill: the first of a run is a seed
	OR	A
	JR	NZ,PS3
	INC	A
	LD	(PRUN),A
	PUSH	BC
	CALL	PUSHS
	POP	BC
	JR	PS3
PS2:	XOR	A
	LD	(PRUN),A
PS3:	LD	HL,(PXR)
	OR	A
	SBC	HL,DE
	RET	Z
	INC	DE
	LD	A,(GRES)
	OR	A
	JR	Z,PS4
	RLC	B
PS4:	RLC	B
	JR	NC,PS1
	PUSH	BC		; the next byte
	CALL	FILLQ
	POP	BC
	JR	PS1
; a seed DE = x, C = y (no room below the strings: not kept)
PUSHS:	LD	HL,(PSP)
	PUSH	DE
	LD	DE,(STRTOP)
	PUSH	HL
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	OR	A
	SBC	HL,DE
	POP	HL
	POP	DE
	RET	NC
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	(HL),C
	INC	HL
	LD	(PSP),HL
	RET
; the last seed -> DE, C; CY = 1: none left
POPS:	LD	HL,(PSP)
	PUSH	DE
	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	POP	DE
	SCF
	RET	Z
	LD	HL,(PSP)
	DEC	HL
	LD	C,(HL)
	DEC	HL
	LD	D,(HL)
	DEC	HL
	LD	E,(HL)
	LD	(PSP),HL
	OR	A
	RET
; dot DE = x (on the screen), C = y (0-199) to be filled? Z = 1 yes (its colour not one PAINT stops at).  Keeps
;   BC, DE, HL.  The row's address kept from the last call (FQY, FQB)
FILLQ:	PUSH	HL
	PUSH	BC
	LD	A,(FQY)
	CP	C
	JR	Z,FILLQ0
	LD	A,C
	LD	(FQY),A
	LD	B,0
	LD	H,B
	LD	L,C
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,BC		; y x 5
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL		; y x 80
	LD	BC,GRAMV
	ADD	HL,BC
	LD	(FQB),HL
FILLQ0:	LD	HL,(FQB)
	LD	C,D
	LD	A,E
	SRL	C
	RRA
	SRL	C
	RRA
	LD	B,A
	LD	A,(GRES)
	OR	A
	LD	A,E
	JR	Z,FILLQH
	AND	3		; GN: x / 4, the two bits
	LD	C,A
	LD	A,B
	LD	B,0
	PUSH	HL
	LD	HL,GNMASK
	JR	FILLQM
FILLQH:	AND	7		; GH: x / 8, the bit
	LD	C,A
	LD	A,B
	SRL	A
	LD	B,0
	PUSH	HL
	LD	HL,GHMASK
FILLQM:	ADD	HL,BC
	LD	C,(HL)
	POP	HL
	ADD	A,L
	LD	L,A
	JR	NC,FILLQ4
	INC	H
FILLQ4:	PUSH	DE		; HL = the byte, C = the dot's bit(s)
	LD	DE,(FQA)	; the byte asked last: its answer is kept (FQK: a bit set = a colour PAINT stops at)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JP	Z,FILLQK
	LD	(FQA),HL
	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
	LD	A,1
	OUT	(0F7H),A
	LD	B,(HL)
	INC	A
	OUT	(0F7H),A
	LD	D,(HL)
	INC	A
	OUT	(0F7H),A
	LD	E,(HL)
	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	LD	A,(GRES)	; GN: a dot's colour bit is set when either of its two bits is (as one dot at a time did)
	OR	A
	JR	Z,FILLQ5
	CALL	FQGN
	LD	B,A
	LD	A,D
	CALL	FQGN0
	LD	D,A
	LD	A,E
	CALL	FQGN0
	LD	E,A
FILLQ5:	LD	IX,FQP		; the pages and their complements
	LD	(IX+0),B
	LD	(IX+1),D
	LD	(IX+2),E
	LD	A,B
	CPL
	LD	(IX+3),A
	LD	A,D
	CPL
	LD	(IX+4),A
	LD	A,E
	CPL
	LD	(IX+5),A
	LD	A,(PBLK)
	LD	H,A
	LD	L,0		; the dots of a colour PAINT stops at: colour c = pages 1-3 bits as c's bits
	BIT	0,H
	JR	Z,FQC1
	LD	A,(IX+3)
	AND	(IX+4)
	AND	(IX+5)
	LD	L,A
FQC1:	BIT	1,H
	JR	Z,FQC2
	LD	A,(IX+0)
	AND	(IX+4)
	AND	(IX+5)
	OR	L
	LD	L,A
FQC2:	BIT	2,H
	JR	Z,FQC3
	LD	A,(IX+3)
	AND	(IX+1)
	AND	(IX+5)
	OR	L
	LD	L,A
FQC3:	BIT	3,H
	JR	Z,FQC4
	LD	A,(IX+0)
	AND	(IX+1)
	AND	(IX+5)
	OR	L
	LD	L,A
FQC4:	BIT	4,H
	JR	Z,FQC5
	LD	A,(IX+3)
	AND	(IX+4)
	AND	(IX+2)
	OR	L
	LD	L,A
FQC5:	BIT	5,H
	JR	Z,FQC6
	LD	A,(IX+0)
	AND	(IX+4)
	AND	(IX+2)
	OR	L
	LD	L,A
FQC6:	BIT	6,H
	JR	Z,FQC7
	LD	A,(IX+3)
	AND	(IX+1)
	AND	(IX+2)
	OR	L
	LD	L,A
FQC7:	BIT	7,H
	JR	Z,FQC8
	LD	A,(IX+0)
	AND	(IX+1)
	AND	(IX+2)
	OR	L
	LD	L,A
FQC8:	LD	A,L
	LD	(FQK),A
FILLQK:	LD	A,(FQK)
	AND	C
	POP	DE
	POP	BC
	POP	HL
	RET
; GN: each two bits -> both set when either is (FQGN: from B; FQGN0: from A)
FQGN:	LD	A,B
FQGN0:	PUSH	BC
	LD	B,A
	AND	0AAH
	RRCA
	OR	B
	LD	C,A
	LD	A,B
	AND	55H
	RLCA
	OR	C
	POP	BC
	RET
GNMASK:	DB	03H,0CH,30H,0C0H
GHMASK:	DB	01H,02H,04H,08H,10H,20H,40H,80H
; A = n -> A = 1 << n
BITOF:	PUSH	BC
	LD	B,A
	INC	B
	LD	A,1
BITOF1:	DEC	B
	JR	Z,BITOF2
	ADD	A,A
	JR	BITOF1
BITOF2:	POP	BC
	RET

CCX	EQU	BWORK+11DH	; 2: CIRCLE: the centre (signed)
CCY	EQU	BWORK+1A3H	; 2
CCR	EQU	BWORK+1A5H	; 2: the radius
CH	EQU	BWORK+10EH	; 5: h (packed)
CKS	EQU	BWORK+113H	; 5: ks
CKE	EQU	BWORK+118H	; 5: ke
CT1	EQU	BWORK+225H	; 5: [in VSTK]
CBIG	EQU	BWORK+22AH	; 1: 1 = h > 1 (x shrunk, not y) [in VSTK]
CARC	EQU	BWORK+11FH	; 1: 1 = an arc
CSEC	EQU	BWORK+1A7H	; 1: 1 = O (lines to the ends)
CSX	EQU	BWORK+22DH	; 2: the arc's ends (shrunk, y up) [in VSTK]
CSY	EQU	BWORK+22FH	; 2: [in VSTK]
CEX	EQU	BWORK+231H	; 2: [in VSTK]
CEY	EQU	BWORK+233H	; 2: [in VSTK]
CKYS	EQU	BWORK+235H	; 3: their places round the circle (octant, place + 8000h, high byte first) [in VSTK]
CKYE	EQU	BWORK+238H	; 3: [in VSTK]
CKYT	EQU	BWORK+23BH	; 3: [in VSTK]
CMX	EQU	BWORK+23EH	; 2: the circle's x, y, d [in VSTK]
CMY	EQU	BWORK+240H	; 2: [in VSTK]
CMD	EQU	BWORK+242H	; 2: [in VSTK]
CP1	EQU	BWORK+244H	; 2: the two points this step: (CMX, scaled CMY) and (CMY, scaled CMX), shrunk [in VSTK]
CP2	EQU	BWORK+246H	; 2: [in VSTK]
CP3	EQU	BWORK+248H	; 2: [in VSTK]
CP4	EQU	BWORK+24AH	; 2: [in VSTK]
CTX	EQU	BWORK+24CH	; 2: CENDP: x a moment [in VSTK]
CHH	EQU	BWORK+24EH	; 2: h x 256 (or 256 / h), rounded [in VSTK]
CQF	EQU	BWORK+288H	; 4: CPT4: each quadrant 0 skip, 1 draw, 2 look [in VSTK]
CWR	EQU	BWORK+28CH	; 1: an arc: 1 = not wrapped (ks <= ke) [in VSTK]
KSU	EQU	BWORK+28DH	; 2: the ends' places + 8000h [in VSTK]
KEU	EQU	BWORK+28FH	; 2: [in VSTK]
COCT	EQU	BWORK+280H	; 8: an arc: each octant 0 = off it, 1 = on it, 2 = an end in it (look at the place) [in VSTK]

; a whole number -16383 - 16383 -> HL (else Error 3)
SINTA:	CALL	EXPR		; -> DE
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	EX	DE,HL
	LD	A,D
	BIT	7,A
	JR	NZ,SINTA1
	CP	40H
	JP	NC,ERR3
	POP	HL
	RET
SINTA1:	CP	0C0H		; -16383 = C001h
	JP	C,ERR3
	JR	NZ,SINTA2
	LD	A,E
	OR	A
	JP	Z,ERR3
SINTA2:	POP	HL
	RET

; CIRCLE [m, Wa] x, y, r [, h [, ks, ke [, O]]]: the circle's dots from the steps found on MZ-1Z002 (basic2k/NOTES.md);
;   the position pointer stays
STCIRC:	CALL	PENARG
	CALL	SINTA
	LD	(CCX),DE
	LD	C,','
	CALL	EXPECT
	CALL	SINTA
	LD	(CCY),DE
	LD	C,','
	CALL	EXPECT
	CALL	SINTA
	BIT	7,D
	JP	NZ,ERR3
	LD	(CCR),DE
	PUSH	HL
	LD	HL,FH41		; h: GH 0.41, GN 0.82
	LD	A,(GRES)
	OR	A
	JR	Z,CIR1
	LD	HL,FH82
CIR1:	LD	DE,CH
	LD	BC,5
	LDIR
	POP	HL
	XOR	A
	LD	(CARC),A
	LD	(CSEC),A
	CALL	GETC
	CP	','
	JP	NZ,CIR9
	INC	HL
	CALL	GETC
	CP	','
	JR	Z,CIR2
	CALL	EXPR
	CALL	NUMCHK
	LD	A,(FACS)	; h below 0: Error 3
	OR	A
	JP	NZ,ERR3
	PUSH	HL
	LD	HL,CH
	CALL	FST
	POP	HL
	CALL	GETC
	CP	','
	JR	NZ,CIR9
CIR2:	INC	HL		; ks (none: 0), ke (none: 2 pi)
	PUSH	HL
	LD	HL,CKS
	CALL	FSTZ
	LD	HL,F2PI
	LD	DE,CKE
	LD	BC,5
	LDIR
	POP	HL
	CALL	GETC
	CP	','
	JR	Z,CIR3
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	LD	HL,CKS
	CALL	FST
	POP	HL
	CALL	GETC
	CP	','
	JR	NZ,CIR4
CIR3:	INC	HL		; (ke cannot be left out after its comma)
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	LD	HL,CKE
	CALL	FST
	POP	HL
CIR4:	LD	A,1
	LD	(CARC),A
	CALL	GETC
	CP	','
	JR	NZ,CIR9
	INC	HL
	LD	C,'O'
	CALL	EXPECT
	LD	A,1
	LD	(CSEC),A
CIR9:	PUSH	HL
	LD	A,1
	LD	(LMODE),A
	XOR	A
	LD	(CBIG),A
	LD	HL,CH		; h > 1: x shrunk by h
	CALL	FLD
	LD	HL,FONE
	CALL	FCMPM
	CP	1
	JR	NZ,CIR10
	LD	(CBIG),A
CIR10:	LD	HL,256		; CHH = h x 256 (h > 1: 256 / h), rounded
	CALL	ITOF
	LD	HL,CH
	LD	A,(CBIG)
	OR	A
	JR	NZ,CIR10B
	CALL	FMULM
	JR	CIR10C
CIR10B:	CALL	FDIVM
CIR10C:	LD	HL,FHALF
	CALL	FADDM
	CALL	FTOI
	JP	C,ERR3
	LD	(CHH),HL
	LD	A,(CARC)	; |ke - ks| >= 2 pi: the whole circle
	OR	A
	JR	Z,CIR11
	LD	HL,CKE
	CALL	FLD
	LD	HL,CKS
	CALL	FSUBM
	XOR	A
	LD	(FACS),A
	LD	HL,F2PI
	CALL	FCMPM
	CP	0FFH
	JR	Z,CIR10A
	XOR	A
	LD	(CARC),A
	JR	CIR11
CIR10A:	LD	HL,CKS		; the ends and their places
	CALL	CENDP
	LD	(CSX),DE
	LD	(CSY),HL
	EX	DE,HL
	LD	IX,CKYS
	CALL	CKEY
	LD	HL,CKE
	CALL	CENDP
	LD	(CEX),DE
	LD	(CEY),HL
	EX	DE,HL
	LD	IX,CKYE
	CALL	CKEY
	LD	IX,CKYS		; both ends at one place but ks <> ke: all the way round (as MZ-1Z002)
	LD	IY,CKYE
	CALL	CKCMP
	JR	NZ,CIR11
	LD	HL,CKS
	CALL	FLD
	LD	HL,CKE
	CALL	FCMPM
	OR	A
	JR	Z,CIR11
	XOR	A
	LD	(CARC),A
CIR11:	LD	HL,0101H	; the whole circle: draw every quadrant
	LD	(CQF),HL
	LD	(CQF+2),HL
	LD	A,(CARC)
	OR	A
	CALL	NZ,COMKT
	LD	HL,(CCR)	; x = r, y = 0, d = 1 - r
	LD	(CMX),HL
	EX	DE,HL
	LD	HL,1
	OR	A
	SBC	HL,DE
	LD	(CMD),HL
	LD	HL,0
	LD	(CMY),HL
CIR12:	LD	HL,(CMX)	; while x >= y
	LD	DE,(CMY)
	OR	A
	SBC	HL,DE
	JP	M,CIR20		; (signed: r = 0 makes x -1)
	LD	A,(CBIG)
	OR	A
	JR	NZ,CIR13
	LD	HL,(CMX)	; h <= 1: (x, y h) and (y, x h)
	LD	(CP1),HL
	LD	HL,(CMY)
	LD	(CP3),HL
	CALL	CSCL
	LD	(CP2),HL
	LD	HL,(CMX)
	CALL	CSCL
	LD	(CP4),HL
	JR	CIR14
CIR13:	LD	HL,(CMY)	; h > 1: (x / h, y) and (y / h, x)
	LD	(CP2),HL
	LD	HL,(CMX)
	LD	(CP4),HL
	CALL	CSCL
	LD	(CP1),HL
	LD	HL,(CMY)
	CALL	CSCL
	LD	(CP3),HL
CIR14:	LD	HL,(CP1)
	LD	DE,(CP2)
	CALL	CPT4
	LD	HL,(CP3)
	LD	DE,(CP4)
	CALL	CPT4
	LD	HL,(CMY)	; y + 1
	INC	HL
	LD	(CMY),HL
	LD	DE,(CMD)
	BIT	7,D
	JR	NZ,CIR15
	LD	A,D
	OR	E
	JR	Z,CIR15
	ADD	HL,HL		; d > 0: x - 1, d += 2 (y - x) + 1
	LD	DE,(CMX)
	DEC	DE
	LD	(CMX),DE
	EX	DE,HL
	ADD	HL,HL
	EX	DE,HL
	OR	A
	SBC	HL,DE
	JR	CIR16
CIR15:	ADD	HL,HL		; d <= 0: d += 2 y + 1
CIR16:	INC	HL
	LD	DE,(CMD)
	ADD	HL,DE
	LD	(CMD),HL
	LD	A,(CARC)	; (an arc: 2K is already slower a step)
	OR	A
	JP	NZ,CIR12
	LD	HL,1		; (MZ-1Z002 takes about 170 T longer a step)
	LD	A,CDSTEP
	CALL	BDELAY
	JP	CIR12
CDSTEP	EQU	11		; CIRCLE's waits (BDELAY): a step, a dot drawn
CDDOT	EQU	17
CIR20:	LD	A,(CSEC)	; O: lines from the centre to the ends
	OR	A
	JR	Z,CIR21
	LD	A,(CARC)
	OR	A
	JR	Z,CIR21
	LD	HL,(CSX)
	LD	DE,(CSY)
	CALL	CLINE0
	LD	HL,(CEX)
	LD	DE,(CEY)
	CALL	CLINE0
CIR21:	POP	HL
	RET

; a line from the centre to it + HL, -DE (y up)
CLINE0:	PUSH	DE
	LD	DE,(CCX)
	LD	(LX1),DE
	ADD	HL,DE
	LD	(LX2),HL
	LD	HL,(CCY)
	LD	(LY1),HL
	POP	DE
	OR	A
	SBC	HL,DE
	LD	(LY2),HL
	JP	SEGMENT

; HL = v (0 - 32767) -> HL = (v H + 128) / 256: h as a fraction of 256 (CHH = h x 256, or 256 / h when h > 1,
;   rounded; MZ-1Z002's dots fit this, not h itself)
CSCL:	LD	DE,(CHH)	; (CHH is at most 256: an 8-bit multiplier, the product in A, H, L)
	DEC	D
	RET	Z		; 256: (v x 256 + 128) / 256 = v
	LD	B,H
	LD	C,L
	XOR	A
	LD	H,A
	LD	L,A
	LD	D,8
CSCL1:	ADD	HL,HL
	RLA
	SLA	E
	JR	NC,CSCL2
	ADD	HL,BC
	ADC	A,0
CSCL2:	DEC	D
	JR	NZ,CSCL1
	LD	DE,128
	ADD	HL,DE
	ADC	A,0
	LD	L,H
	LD	H,A
	RET

; FAC -> HL = rounded away from 0 at .5
CRND:	LD	A,(FACS)
	PUSH	AF
	XOR	A
	LD	(FACS),A
	LD	HL,FHALF
	CALL	FADDM
	CALL	FTOI
	POP	AF
	OR	A
	RET	Z
	XOR	A
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	RET
; HL (signed) shrunk as the circle's dots (by CSCL on its size, the sign kept)
CSCLS:	BIT	7,H
	JR	Z,CSCL
	XOR	A
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	CALL	CSCL
	XOR	A
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	RET

; the end at angle (HL, packed) -> DE = x, HL = y (y up), shrunk as the dots
CENDP:	PUSH	HL
	CALL	FLD
	CALL	FCOS
	CALL	CMULR
	CALL	CRND
	LD	(CTX),HL	; (x kept here a moment)
	POP	HL
	CALL	FLD
	CALL	FSIN
	CALL	CMULR
	CALL	CRND
	LD	A,(CBIG)
	OR	A
	JR	NZ,CENDP1
	CALL	CSCLS		; h <= 1: y shrunk
	LD	DE,(CTX)
	RET
CENDP1:	PUSH	HL		; h > 1: x shrunk
	LD	HL,(CTX)
	CALL	CSCLS
	EX	DE,HL
	POP	HL
	RET
; FAC *= r
CMULR:	LD	HL,CT1
	CALL	FST
	LD	HL,(CCR)
	CALL	ITOF
	LD	HL,CT1
	JP	FMULM

; the place round the circle of the dot HL = x, DE = y (y up) -> (IX) 3 bytes: the octant, then its place + 8000h
;   (high byte first), growing anticlockwise.  0: x > 0, 0 <= y <= x (y); 1: y > x >= ... (-x); 2 (-x); 3 (-x-y: the
;   SBC leaves y + x in DE); 4 (-y);
;   5 (x); 6 (x); 7 (y)
CKEY:	LD	A,H		; x > 0?
	OR	L
	JR	Z,CKEY2
	BIT	7,H
	JR	NZ,CKEY2
	BIT	7,D		; y >= 0?
	JR	NZ,CKEY6
	PUSH	HL		; y <= x: 0 (y), else 1 (-x)
	OR	A
	SBC	HL,DE
	POP	HL
	LD	B,0
	JR	NC,CKEYD
	LD	B,1
	JR	CKEYNX
CKEY2:	LD	A,D		; x <= 0: y > 0?
	OR	E
	JR	Z,CKEY4
	BIT	7,D
	JR	NZ,CKEY4
	CALL	CKNEGX		; -x <= y: 2 (-x), else 3 (-y)
	PUSH	HL
	EX	DE,HL
	OR	A
	SBC	HL,DE		; y - (-x)
	EX	DE,HL
	POP	HL
	LD	B,2
	JR	NC,CKEYH
	LD	B,3
	JR	CKEYNY
CKEY4:	BIT	7,H		; x < 0 (y <= 0)?
	JR	Z,CKEY6
	CALL	CKNEGX		; -y <= -x: 4 (-y), else 5 (x)
	PUSH	HL
	PUSH	DE
	XOR	A
	SUB	E
	LD	E,A
	SBC	A,A
	SUB	D
	LD	D,A		; -y
	OR	A
	SBC	HL,DE		; -x - (-y)
	POP	DE
	POP	HL
	LD	B,4
	JR	NC,CKEYNY
	LD	B,5
	CALL	CKNEGX		; (x again)
	JR	CKEYH
CKEY6:	PUSH	HL		; else (x >= 0, y < 0; or 0, 0): x <= -y: 6 (x), else 7 (y)
	PUSH	DE
	XOR	A
	SUB	E
	LD	E,A
	SBC	A,A
	SUB	D
	LD	D,A
	EX	DE,HL
	OR	A
	SBC	HL,DE		; -y - x
	POP	DE
	POP	HL
	LD	B,6
	JR	NC,CKEYH
	LD	B,7
	JR	CKEYD
CKEYNX:	CALL	CKNEGX		; place -x
	JR	CKEYH
CKEYNY:	XOR	A		; place -y
	SUB	E
	LD	E,A
	SBC	A,A
	SUB	D
	LD	D,A
CKEYD:	EX	DE,HL		; place = DE
CKEYH:	LD	(IX+0),B	; place = HL
	LD	A,H
	XOR	80H
	LD	(IX+1),A
	LD	(IX+2),L
	RET
CKNEGX:	XOR	A		; HL = -HL
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	RET

; compare 3 bytes (IX) with (IY): CY = 1 when (IX) < (IY)
CKCMP:	LD	A,(IX+0)
	CP	(IY+0)
	RET	NZ
	LD	A,(IX+1)
	CP	(IY+1)
	RET	NZ
	LD	A,(IX+2)
	CP	(IY+2)
	RET

; the 4 dots (+-HL, +-DE) about the centre (y up), each if on the arc.  HL, DE >= 0: (x, y), (-x, y), (-x, -y), (x, -y)
;   are in quadrants 0-3, whose octants are 2q, 2q+1, 2q+2 (8 = 0) or 6 (the centre): CQF says skip / draw / look
CPT4:	LD	A,(CQF)
	CALL	CPT1
	XOR	A		; -x
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	LD	A,(CQF+1)
	CALL	CPT1
	XOR	A		; -y
	SUB	E
	LD	E,A
	SBC	A,A
	SUB	D
	LD	D,A
	LD	A,(CQF+2)
	CALL	CPT1
	XOR	A		; x
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	LD	A,(CQF+3)
; one dot HL = x, DE = y (y up) about the centre: A = 0 skip, 1 draw, 2 draw if on the arc
CPT1:	OR	A
	RET	Z
	PUSH	HL
	PUSH	DE
	DEC	A
	JR	Z,CPT1A
	CALL	COCTB		; the octant's entry: 1 on, 0 off, 2 an end in it
	DEC	A
	JR	Z,CPT1A
	JP	M,CPT1X
	JP	CPTB
CPT1A:	LD	BC,(CCX)	; the screen: (cx + x, cy - y)
	ADD	HL,BC
	EX	DE,HL
	LD	B,H
	LD	C,L
	LD	HL,(CCY)
	OR	A
	SBC	HL,BC
	LD	B,H
	LD	C,L
	CALL	PLOT
	JR	C,CPT1X		; (drawn: MZ-1Z002 takes about 245 T longer a dot, measured)
	LD	HL,1
	LD	A,CDDOT
	CALL	BDELAY
CPT1X:	POP	DE
	POP	HL
	RET
; an end's octant B: the dot's place round the circle (as CKEY: 0, 7 y; 1, 2 -x; 3 -x-y (CKEY's own); 4 -y; 5, 6 x)
;   against the ends'
CPTB:	LD	A,B
	OR	A
	JR	Z,CPTBY
	CP	7
	JR	Z,CPTBY
	CP	5
	JR	NC,CPTBP
	CP	3
	JR	C,CPTBNX
	JR	NZ,CPTB4Y
	ADD	HL,DE		; 3: -(x + y)
	JR	CPTBNX
CPTB4Y:	EX	DE,HL
CPTBNX:	CALL	CKNEGX
	JR	CPTBP
CPTBY:	EX	DE,HL
CPTBP:	LD	A,H		; + 8000h, as the ends' places
	XOR	80H
	LD	H,A
	LD	C,0		; C bit 0: t >= ks, bit 1: t <= ke
	LD	A,(CKYS)
	CP	B
	JR	Z,CPTB1
	JR	NC,CPTB2
	INC	C
	JR	CPTB2
CPTB1:	LD	DE,(KSU)
	PUSH	HL
	OR	A
	SBC	HL,DE
	POP	HL
	JR	C,CPTB2
	INC	C
CPTB2:	LD	A,(CKYE)
	CP	B
	JR	Z,CPTB3
	JR	C,CPTB4
	INC	C
	INC	C
	JR	CPTB4
CPTB3:	LD	DE,(KEU)
	EX	DE,HL
	OR	A
	SBC	HL,DE
	JR	C,CPTB4
	INC	C
	INC	C
CPTB4:	LD	A,(CWR)		; not wrapped: both; wrapped: either
	OR	A
	LD	A,C
	JR	NZ,CPTB5
	OR	A
	JR	NZ,CPTBD
	JP	CPT1X
CPTB5:	CP	3
	JP	NZ,CPT1X
CPTBD:	POP	DE
	POP	HL
	PUSH	HL
	PUSH	DE
	JP	CPT1A

; an arc: COCT from the ends' octants (ks <= ke, or one place: ks <= t <= ke; else t >= ks or t <= ke)
COMKT:	LD	IX,CKYS
	LD	IY,CKYE
	CALL	CKCMP
	LD	C,1		; C = 1: not wrapped
	JR	Z,COMK1
	JR	C,COMK1
	DEC	C
COMK1:	LD	A,(CKYS)
	LD	D,A
	LD	A,(CKYE)
	LD	E,A
	LD	IY,COCT
	LD	B,0
COMK2:	LD	A,B
	CP	D
	JR	Z,COMK5
	CP	E
	JR	Z,COMK5
	LD	A,D		; H = FFh: after ks's octant
	CP	B
	SBC	A,A
	LD	H,A
	LD	A,B		; L = FFh: before ke's octant
	CP	E
	SBC	A,A
	LD	L,A
	LD	A,C
	OR	A
	LD	A,H
	JR	Z,COMK3
	AND	L
	JR	COMK4
COMK3:	OR	L
COMK4:	AND	1
	JR	COMK6
COMK5:	LD	A,2
COMK6:	LD	(IY+0),A
	INC	IY
	INC	B
	BIT	3,B
	JR	Z,COMK2
	LD	A,C
	LD	(CWR),A
	LD	HL,(CKYS+1)	; (high byte first)
	LD	A,H
	LD	H,L
	LD	L,A
	LD	(KSU),HL
	LD	HL,(CKYE+1)
	LD	A,H
	LD	H,L
	LD	L,A
	LD	(KEU),HL
	LD	IY,CQF		; each quadrant: skip when its octants 2q, 2q+1 are off (a dot on an axis is also another
	LD	B,0		;   quadrant's, which draws it); draw when 2q, 2q+1, 2q+2 and 6 (the centre) are on; else look
COMK7:	LD	A,B
	ADD	A,A
	CALL	COCTA
	LD	D,A		; D = OR, E = AND
	LD	E,A
	LD	A,B
	ADD	A,A
	INC	A
	CALL	COCTA
	LD	H,A
	OR	D
	JR	Z,COMK9		; 2q, 2q+1 off: skip (A = 0)
	LD	A,H
	AND	E
	LD	E,A
	LD	A,B
	ADD	A,A
	ADD	A,2
	CALL	COCTA
	AND	E
	LD	E,A
	LD	A,6
	CALL	COCTA
	AND	E
	DEC	A		; all on (AND 1): draw (1); else look (2)
	LD	A,1
	JR	Z,COMK9
	INC	A
COMK9:	LD	(IY+0),A
	INC	IY
	INC	B
	BIT	2,B
	JR	Z,COMK7
	RET
; A = COCT's entry for octant A (0-8: 8 = 0)
COCTA:	AND	7
	ADD	A,COCT AND 0FFH
	LD	L,A
	ADC	A,COCT/256
	SUB	L
	LD	H,A
	LD	A,(HL)
	RET

; A = COCT's entry for the dot HL = x, DE = y (both kept): the octant as CKEY finds it
COCTB:	CALL	COCTN
	PUSH	HL
	LD	A,B
	ADD	A,COCT AND 0FFH
	LD	L,A
	ADC	A,COCT/256
	SUB	L
	LD	H,A
	LD	A,(HL)
	POP	HL
	RET
COCTN:	LD	A,H		; x > 0?
	OR	L
	JR	Z,COCT2
	BIT	7,H
	JR	NZ,COCT2
	BIT	7,D		; y >= 0?
	JR	NZ,COCT6
	PUSH	HL		; y <= x: 0, else 1
	OR	A
	SBC	HL,DE
	POP	HL
	LD	B,0
	RET	NC
	INC	B
	RET
COCT2:	LD	A,D		; x <= 0: y > 0?
	OR	E
	JR	Z,COCT4
	BIT	7,D
	JR	NZ,COCT4
	PUSH	HL		; -x <= y (x + y >= 0): 2, else 3
	ADD	HL,DE
	LD	A,H
	POP	HL
	LD	B,2
	RLA
	RET	NC
	INC	B
	RET
COCT4:	BIT	7,H		; x < 0 (y <= 0)?
	JR	Z,COCT6
	LD	A,E		; -y <= -x (y - x >= 0): 4, else 5
	SUB	L
	LD	A,D
	SBC	A,H
	LD	B,4
	RLA
	RET	NC
	INC	B
	RET
COCT6:	PUSH	HL		; else: x <= -y (x + y <= 0): 6, else 7
	ADD	HL,DE
	LD	A,H
	OR	L
	LD	B,6
	JR	Z,COCT7
	BIT	7,H
	JR	NZ,COCT7
	INC	B
COCT7:	POP	HL
	RET

; the default h (as the number typed would be)
FH82:	DB	0C0H,01FH,085H,0EBH,0D1H	; 0.82
FH41:	DB	0BFH,01FH,085H,0EBH,0D1H	; 0.41
