; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; mon4.asm -- 2K BASIC: MON's S (placed in the BASIC's body for room; mon2.asm has the rest)

MONS:	CALL	MNAME		; S
	LD	A,1
	CALL	THDRMK
MONS1:	LD	DE,MSADR
	CALL	MADDR
	PUSH	HL
	LD	DE,MEADR
	CALL	MADDR
	POP	DE
	OR	A
	SBC	HL,DE		; E - S
	JR	C,MONS1
	IF	MZ80B		; (SB-1520 writes E - S bytes: the end not in it; 0 is 64 KB, as there)
	ELSE
	INC	HL
	ENDIF
	LD	(THDR+12H),HL
	LD	(THDR+14H),DE
	LD	DE,MJADR
	CALL	MADDR
	LD	(THDR+16H),HL
	CALL	TWHDR
	LD	HL,(THDR+14H)
	LD	DE,(THDR+12H)
	CALL	TWBODY
	CALL	TSTOP
	JP	MONP
