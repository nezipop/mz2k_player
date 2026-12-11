; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; misc.asm -- 2K BASIC: BOOT (as MZ-1Z001 is seen to do).  KLIST, CHANGE (left out of 2K BASIC: not needed in the player. 2026-12-02), REW / FAST (back 2026-12-03: GOLGO 13 uses REW)

; BOOT: the IPL starts again (PC3 low)
STBOOT:	LD	A,06H
	OUT	(PPICW),A
	JR	$

; REW / FAST: a low pulse on port A bit 1 / a high one on bit 0
	IF	MZ80B		; (SB-5520: REW a low pulse on bit 1, FAST a high one on bit 0)
STREW:	LD	A,(PASH)
	AND	0FDH
	JR	STFAS2
STFAST:	LD	A,(PASH)
	OR	01H
	ELSE
STREW:	LD	C,0FEH
	JR	STFAS1
STFAST:	LD	C,0FDH
STFAS1:	LD	A,(PASH)
	AND	C
	ENDIF
STFAS2:	OUT	(PPIA),A
	LD	A,(PASH)
	OUT	(PPIA),A
	RET

