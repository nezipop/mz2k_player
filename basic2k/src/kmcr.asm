; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; kmcr.asm -- 2K BASIC (placed apart for room)
; CR: the mode ends (CHANGE stays)
KMCR:	LD	A,(KMODE)
	AND	8
	LD	(KMODE),A
	RET
