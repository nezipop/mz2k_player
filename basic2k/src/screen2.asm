; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; screen2.asm -- 2K BASIC: screen.asm's second half (LINE / BLINE on), after the entry at 028Eh
; LINE x1, y1, x2, y2 [, x3, y3 ...] / BLINE: the pointer ends at the last point
STBLIN:	XOR	A
	JR	STLIN1
STLINE:	LD	A,1
STLIN1:	LD	(LMODE),A
	CALL	GETXY
	LD	(POSH),DE
	LD	(POSV),BC
	LD	C,','
	CALL	EXPECT
LINE1:	LD	DE,(POSH)	; from the last point (SEGMENT may change LX / LY round)
	LD	(LX1),DE
	LD	DE,(POSV)
	LD	(LY1),DE
	CALL	GETXY
	LD	(LX2),DE
	LD	(LY2),BC
	LD	(POSH),DE
	LD	(POSV),BC
	PUSH	HL
	CALL	SEGMENT
	POP	HL
	CALL	SKCOM
	RET	NZ
	JR	LINE1

; draw (LX1, LY1) - (LX2, LY2): along the longer axis from its smaller end, the other axis moves when the sum of
;   its length passes the longer length (no half step at the start)
SEGMENT:LD	HL,(LX2)
	LD	DE,(LX1)
	OR	A
	SBC	HL,DE
	CALL	ABSHL
	LD	(LDX),HL
	LD	HL,(LY2)
	LD	DE,(LY1)
	OR	A
	SBC	HL,DE
	CALL	ABSHL
	LD	(LDY),HL
	LD	DE,(LDX)
	OR	A
	SBC	HL,DE		; dy - dx
	JR	Z,SEGX
	JP	NC,SEGY
SEGX:	; x the longer: from the left end
	LD	HL,(LX2)
	LD	DE,(LX1)
	OR	A
	SBC	HL,DE
	CALL	C,SEGSWP
	LD	HL,(LY2)
	LD	DE,(LY1)
	OR	A
	SBC	HL,DE
	LD	A,1
	JR	NC,SEGX1
	LD	A,0FFH
SEGX1:	LD	(LSTEP),A
	LD	HL,0
	LD	(LERR),HL
	LD	DE,(LX1)
	LD	BC,(LY1)
	CALL	PLOT
	LD	HL,(LDX)
SEGX2:	LD	A,H
	OR	L
	RET	Z
	PUSH	HL
	INC	DE
	LD	HL,(LERR)
	PUSH	DE
	LD	DE,(LDY)
	ADD	HL,DE
	LD	DE,(LDX)
	JR	C,SEGX3
	OR	A
	SBC	HL,DE
	JR	NC,SEGX4
	ADD	HL,DE
	JR	SEGX5
SEGX3:	OR	A
	SBC	HL,DE
SEGX4:	LD	A,(LSTEP)	; the minor step
	OR	A
	JP	M,SEGX6
	INC	BC
	JR	SEGX5
SEGX6:	DEC	BC
SEGX5:	LD	(LERR),HL
	POP	DE
	CALL	PLOT
	POP	HL
	DEC	HL
	JR	SEGX2
SEGY:	; y the longer: from the top end
	LD	HL,(LY2)
	LD	DE,(LY1)
	OR	A
	SBC	HL,DE
	CALL	C,SEGSWP
	LD	HL,(LX2)
	LD	DE,(LX1)
	OR	A
	SBC	HL,DE
	LD	A,1
	JR	NC,SEGY1
	LD	A,0FFH
SEGY1:	LD	(LSTEP),A
	LD	HL,0
	LD	(LERR),HL
	LD	DE,(LX1)
	LD	BC,(LY1)
	CALL	PLOT
	LD	HL,(LDY)
SEGY2:	LD	A,H
	OR	L
	RET	Z
	PUSH	HL
	INC	BC
	LD	HL,(LERR)
	PUSH	BC
	LD	BC,(LDX)
	ADD	HL,BC
	LD	BC,(LDY)
	JR	C,SEGY3
	OR	A
	SBC	HL,BC
	JR	NC,SEGY4
	ADD	HL,BC
	POP	BC
	JR	SEGY5
SEGY3:	OR	A
	SBC	HL,BC
SEGY4:	POP	BC
	LD	A,(LSTEP)
	OR	A
	JP	M,SEGY6
	INC	DE
	JR	SEGY5
SEGY6:	DEC	DE
SEGY5:	LD	(LERR),HL
	CALL	PLOT
	POP	HL
	DEC	HL
	JR	SEGY2
SEGSWP:	LD	HL,(LX1)	; the two points change places
	LD	DE,(LX2)
	LD	(LX1),DE
	LD	(LX2),HL
	LD	HL,(LY1)
	LD	DE,(LY2)
	LD	(LY1),DE
	LD	(LY2),HL
	RET
ABSHL:	RET	NC		; (after SBC: CY = 1 when it went below 0)
	LD	A,H
	CPL
	LD	H,A
	LD	A,L
	CPL
	LD	L,A
	INC	HL
	RET

; PATTERN n, s$ [, n, s$ ...]: each byte of s$ = 8 dots from the position pointer to the right (bit 7 first), set or
;   reset; then the pointer goes up (n > 0) or down (n < 0) a dot; after |n| bytes, 8 dots right and back to its row
STPAT:	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	LD	A,H		; -24 - -1, 1 - 24
	OR	A
	JR	Z,STPAT1
	INC	A
	JP	NZ,ERR3
	LD	A,L
	CP	0E8H
	JP	C,ERR3
	JR	STPAT2
STPAT1:	LD	A,L
	OR	A
	JP	Z,ERR3
	CP	25
	JP	NC,ERR3
STPAT2:	LD	(PN),A
	POP	HL
	LD	C,','
	CALL	EXPECT
	CALL	EXPR
	CALL	STRCHK
	PUSH	HL
	LD	HL,(STRP)
	LD	(PSTR),HL
	LD	A,(STRL)
	LD	(PLEN),A
	LD	HL,(POSV)
	LD	(PY0),HL
	XOR	A
	LD	(PCNT),A
PAT1:	LD	A,(PLEN)
	OR	A
	JR	Z,PAT9
	DEC	A
	LD	(PLEN),A
	LD	HL,(PSTR)
	LD	A,(HL)
	INC	HL
	LD	(PSTR),HL
	LD	L,A		; the byte's 8 dots
	LD	H,8
	LD	DE,(POSH)
	LD	BC,(POSV)
PAT2:	LD	A,1
	SLA	L
	JR	C,PAT3
	XOR	A
PAT3:	LD	(LMODE),A
	CALL	PLOTP
	INC	DE
	DEC	H
	JR	NZ,PAT2
	LD	HL,(POSV)	; up / down a dot
	LD	A,(PN)
	OR	A
	JP	M,PAT4
	DEC	HL
	JR	PAT5
PAT4:	INC	HL
	NEG
PAT5:	LD	(POSV),HL
	LD	B,A		; |n|
	LD	A,(PCNT)
	INC	A
	CP	B
	JR	C,PAT6
	LD	HL,(PY0)	; a column done: 8 dots right, back to the first row
	LD	(POSV),HL
	LD	HL,(POSH)
	LD	DE,8
	ADD	HL,DE
	LD	(POSH),HL
	XOR	A
PAT6:	LD	(PCNT),A
	JR	PAT1
PAT9:	POP	HL
	CALL	SKCOM
	RET	NZ
	JP	STPAT

; POINT(x, y): the pages set there (page 1 = 1, 2 = 2, 3 = 4); outside the screen: Error 3
FNPNT:	CALL	GETXY
	PUSH	HL
	CALL	GADDR
	JP	C,ERR3
	LD	C,A		; (GN: either of the two bits: they are set together)
	LD	B,0
	IF	MZ80B
	LD	D,2
	LD	E,D
	ELSE
	LD	D,4
	LD	E,3
	ENDIF
	LD	A,(E8SH)	; the G-RAM window open (no stack use until it is closed: the stack is behind it)
	AND	3FH
	OR	80H
	OUT	(PIOA),A
FNPNT1:	LD	A,E
	IF	MZ80B
	DEC	A		; (F4h: the pages shown kept)
	PUSH	BC
	LD	B,A
	LD	A,(GSHOW)
	ADD	A,A
	OR	B
	POP	BC
	OUT	(0F4H),A
	ELSE
	OUT	(0F7H),A
	ENDIF
	LD	A,(HL)
	AND	C
	JR	Z,FNPNT2
	LD	A,B
	OR	D
	LD	B,A
FNPNT2:	SRL	D
	DEC	E
	JR	NZ,FNPNT1
	IF	MZ80B		; (the MZ-80B's monitor is not MZ-1Z001's: no entry at 0500h there)
	ELSE
	JP	FNPNT3
	DS	0500H-$
; 0500h (not in the manual; as MZ-1Z001 / 1Z002, seen from outside; 2026-12-03, GOLGO 13 calls it between its screens): wait 4.0 seconds
;   (the real one: 16,001,934 T-states whatever the registers; A, DE, HL kept, BC = 0 after)
WAIT4:	PUSH	AF
	PUSH	BC
	PUSH	DE
	LD	E,10
	LD	BC,25650	; the first round is short, the nine after it are 65536 each: 615,474 rounds of 26 T-states
WAIT4A:	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,WAIT4A
	DEC	E
	JR	NZ,WAIT4A
	POP	DE
	POP	BC
	POP	AF
	RET
	ENDIF
FNPNT3:	LD	A,(E8SH)	; closed
	OUT	(PIOA),A
	IF	COLOR
	ELSE
	IF	MZ80B
	CALL	GSETF4
	ELSE
	LD	A,(GIN)		; (MZ-1Z002 leaves F7h at 1)
	OUT	(0F7H),A
	ENDIF
	ENDIF
	LD	A,B
	CALL	ATOFAC
	XOR	A
	LD	(VALTYP),A
	POP	HL
	LD	C,')'
	JP	EXPECT

; POSH / POSV: the position pointer
FNPOS:	LD	A,(HL)
	INC	HL
	CP	'H'
	JR	Z,FNPOS1
	CP	'V'
	JP	NZ,ERR1
	LD	DE,(POSV)
	JR	FNPOS2
FNPOS1:	LD	DE,(POSH)
FNPOS2:	PUSH	HL
	EX	DE,HL
	CALL	ITOF
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
