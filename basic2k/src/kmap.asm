; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; kmap.asm -- 2K BASIC: カナ / GRPH (placed apart for room)
; GETKY's character: HL = its entry in KEYTAB / KEYTABS -> A.  In カナ or GRPH, rows 4-9 and row 10 bit 0 come from that
;   mode's table (kmtab_*.inc: what MZ-1Z001 types; 00h = nothing).  Keeps BC, DE, HL
KMAP:	LD	A,(KMODE)
	AND	5
	LD	A,(HL)
	RET	Z		; neither: the normal character
	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	B,A
	LD	DE,-KEYTAB
	ADD	HL,DE
	LD	A,L		; 0-95, 96-191 with SHIFT
	LD	HL,KBASE
	CP	96
	JR	C,KM1
	SUB	96
	INC	HL
	INC	HL
KM1:	LD	C,A
	LD	A,(KMODE)	; GRPH: the third and fourth bases
	RRA
	JR	NC,KM2
	LD	DE,4
	ADD	HL,DE
KM2:	LD	A,C
	SUB	32		; from row 4
	JR	C,KMN
	CP	49
	JR	NC,KMN
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	LD	L,A
	LD	H,0
	ADD	HL,DE
	LD	B,(HL)
KMN:	LD	A,B
	POP	BC
	POP	DE
	POP	HL
	RET
KBASE:	DW	KTKANA,KTKANS,KTGRPH,KTGRPS
