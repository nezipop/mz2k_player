; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; printer2.asm -- 2K BASIC: PRINT/P, LIST/P (placed apart for room).  IMAGE/P (left out of 2K BASIC: not needed in the player. 2026-12-02)

; PRINT/P ... (HL on 'P')
STPRP:	INC	HL
	LD	A,1
	LD	(PDEV),A
	CALL	STPR0
	XOR	A
	LD	(PDEV),A
	RET
; LIST/P [range]
STLSTP:	INC	HL
	LD	A,1
	LD	(PDEV),A
	JP	LIST		; (READY puts PDEV back)
