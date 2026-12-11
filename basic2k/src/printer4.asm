; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; printer4.asm -- 2K BASIC: the printer's new line, PAGE/P (placed apart for room)

; LETNL while PDEV = 1: the item's end and LF
LLETNL:	CALL	LSEQ
	LD	A,0AH
	CALL	LOUT
	XOR	A
	LD	(PCOL),A
	RET
; A = the column now (the screen's or the printer's)
GETCOL:	LD	A,(PDEV)
	OR	A
	LD	A,(CSRX)
	RET	Z
	LD	A,(PCOL)
	RET

