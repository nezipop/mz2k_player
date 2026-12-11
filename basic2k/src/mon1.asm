; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; mon1.asm -- 2K BASIC: MON, the monitor's commands as MZ-1Z001 is seen to work them (basic2k/NOTES.md; our own code):
;   "*" and a line: D (dump), M (change bytes), J (jump), L / V / S (the tape: mon2.asm); any other line: "*" again.
;   An address is 4 hex digits (capitals; more are not read), a byte 2; a wrong one asks again.  BREAK: back to "*".
;   J 1300 is the BASIC's hot start (as MZ-1Z001's)

MONF	EQU	WORK+14		; 1: in MON (the tape's BREAK and CHECK SUM ERROR come back to "*")

STMON:	LD	A,1
	LD	(MONF),A
MONP:	LD	SP,STACKT	; the prompt
	LD	A,27H		; (the monitor's GETL takes 27h characters)
	LD	(GETLN),A
	CALL	MONNL
	LD	A,'*'
	CALL	PRNT
	CALL	MGETL
	LD	A,(LINEBUF+1)
	CP	'D'
	JR	Z,MOND
	CP	'M'
	JR	Z,MONM
	CP	'J'
	JR	Z,MONJ
	JP	MONT		; L, V, S, or nothing (mon2.asm)

; a line typed into LINEBUF (BREAK: back to "*")
MGETL:	LD	DE,LINEBUF
	CALL	GETL
	LD	A,(DE)
	CP	0BH
	JR	Z,MONP
	RET
; message DE, a line typed after it
MASK:	CALL	MSG
	JR	MGETL
; an address after the message DE (7 characters: "S-ADR.$") -> HL; a wrong one: asked again
MADDR:	PUSH	DE
	CALL	MASK
	POP	DE
	PUSH	DE
	LD	DE,LINEBUF+7
	CALL	HLHEX
	POP	DE
	JR	C,MADDR
	RET

MONJ:	LD	DE,MJADR	; J: the jump (a RET comes back to "*")
	CALL	MADDR
	LD	DE,MONP
	PUSH	DE
	JP	(HL)

MONM:	LD	DE,MMADR	; M: "addr byte " and a new byte (none: on), a wrong one: the address asked again
	CALL	MADDR
MONM1:	CALL	MPRHL
	CALL	PRNTS
	LD	A,(HL)
	CALL	MPRA
	CALL	PRNTS
	CALL	MGETL
	LD	A,(LINEBUF+7)	; (the spaces at the end are dropped: nothing typed leaves 0Dh here)
	CP	0DH
	JR	Z,MONM2
	LD	DE,LINEBUF+8
	CALL	TWOHEX
	JR	C,MONM
	LD	(HL),A
MONM2:	INC	HL
	JR	MONM1

MOND:	LD	DE,MSADR	; D: from S to E (on past FFFFh to 0), 8 bytes a row; SPACE held: it waits
	CALL	MADDR
	PUSH	HL
	LD	DE,MEADR
	CALL	MADDR
	EX	DE,HL		; DE = the end
	POP	HL
MOND1:	CALL	MONNL		; a row: "addr " then " bb" each
	CALL	MPRHL
	CALL	PRNTS
	LD	B,8
MOND2:	CALL	BRKEY
	JP	Z,MONP
	CALL	PRNTS
	LD	A,(HL)
	CALL	MPRA
	LD	A,H
	CP	D
	JR	NZ,MOND3
	LD	A,L
	CP	E
	JP	Z,MONP		; the last byte
MOND3:	INC	HL
	DJNZ	MOND2
	LD	BC,MDWAIT	; (as MZ-1Z001: about 20 ms a row)
MOND5:	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,MOND5
MOND4:	LD	A,3		; SPACE down: wait
	CALL	KROW
	AND	2
	JR	NZ,MOND4
	JR	MOND1
MDWAIT	EQU	680		; (26 T a count)

