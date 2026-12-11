; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; gaddrp.asm -- 2K BASIC: from screen.asm, placed apart for room (0038h took 3 bytes)

; PATTERN's dot: no checks (past the right edge it goes on in the next row, as the address does; MZ-1Z001 and
;   MZ-1Z002 alike); CY = 1 only when the address is past the 16 KB of the page
GADDRP:	PUSH	DE
	CALL	GADRC
	POP	DE
	BIT	7,H
	RET	NZ
	SCF
	RET
