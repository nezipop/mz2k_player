; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; lstraw.asm -- 2K BASIC: LIST's raw text of REM / DATA (placed apart for room).  HL = the text, D = 0 REM / 1 DATA; goes on at LSTLN
LSTRAW:	LD	C,0		; C: bit 0 = inside quotes (D = 0 REM: to the end; D = 1 DATA: to a ':' outside quotes)
LSTRW:	LD	A,(HL)
	CP	0DH
	JP	Z,LSTLN
	CP	22H
	JR	NZ,LSTRW1
	INC	C
LSTRW1:	CP	':'
	JR	NZ,LSTRW2
	BIT	0,D
	JR	Z,LSTRW2
	BIT	0,C
	JP	Z,LSTLN
LSTRW2:	INC	HL
	CALL	PRNTQ
	JR	LSTRW
; PRNTQ: A as a character on the screen even when it is a control code (LIST of a string / REM / DATA: as MZ-1Z001/2 do);
;   to the printer: as PRNT
PRNTQ:	CP	1EH
	JP	NC,PRNT
	PUSH	AF
	LD	A,(PDEV)
	OR	A
	JR	NZ,PRNTQ1
	POP	AF
	PUSH	HL
	PUSH	DE
	PUSH	BC
	PUSH	AF
	JP	PRCHR
PRNTQ1:	POP	AF
	JP	PRNT
