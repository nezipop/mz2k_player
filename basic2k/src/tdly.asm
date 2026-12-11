; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; tdly.asm -- 2K BASIC: the tape's waits (MZ-1Z001 waits about 0.6 s after STOP, 8.3 s after REC before the signal and
;   8.3 s after it, for SAVE and MON's S).  HL = tens of ms (about 40,000 T each); BREAK stops the deck (TBRK)
TDLY:	CALL	BRKEY
	JP	Z,TBRK
	LD	C,12
TDLY1:	DJNZ	TDLY1
	DEC	C
	JR	NZ,TDLY1
	DEC	HL
	LD	A,H
	OR	L
	JR	NZ,TDLY
	RET
