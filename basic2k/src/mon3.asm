; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; mon3.asm -- 2K BASIC: MON's RST 38h, a new line, hex out, two prompts (placed apart for room; J-ADR, M-ADR: 2kbasic.asm)

; RST 38h (0038h jumps here), from anywhere: AF BC DE HL and the RST's address in hex where the cursor is, then MON's
;   "*" (as MZ-1Z001: "1245 3456 789A BCDE C017").  J 1300 goes back to the BASIC
MRST:	PUSH	HL
	PUSH	DE
	PUSH	BC
	PUSH	AF
	LD	B,4
MRST1:	POP	HL
	CALL	MPRHL
	CALL	PRNTS
	DJNZ	MRST1
	POP	HL
	DEC	HL
	CALL	MPRHL
	JP	STMON

MONNL:	LD	A,(CSRX)	; a new line unless at a row's start
	OR	A
	RET	Z
	JP	LETNL
MPRHL:	LD	A,H		; HL in hex
	CALL	MPRA
	LD	A,L
MPRA:	PUSH	AF		; A in hex
	RRCA
	RRCA
	RRCA
	RRCA
	CALL	MPRA1
	POP	AF
MPRA1:	CALL	ASC
	JP	PRNT

MSADR:	DB	"S-ADR.$",0DH
MEADR:	DB	"E-ADR.$",0DH
