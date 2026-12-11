; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; twpr0.asm -- 2K BASIC: STOP, then the wait before REC (twpre.asm; placed apart for room)
TWPR0:	CALL	TSTOP
	LD	HL,TDLS
	JP	TDLY
