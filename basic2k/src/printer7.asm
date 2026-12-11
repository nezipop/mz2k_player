; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; printer7.asm -- 2K BASIC: GETKYD (COPY/P's wait (left out of 2K BASIC: not needed in the player. 2026-12-02))
; GETKY read twice a moment apart, for GETL's keys: a key and SHIFT pressed together are read as the two together
;   (MZ-1Z001's GETKY guards against chatter too); not the same: 00h (read again next time)
GETKYD:	CALL	GETKY
	OR	A
	RET	Z
	PUSH	BC
	LD	C,A
	LD	B,40
GKD1:	DJNZ	GKD1
	CALL	GETKY
	CP	C
	POP	BC
	RET	Z
	XOR	A
	RET
