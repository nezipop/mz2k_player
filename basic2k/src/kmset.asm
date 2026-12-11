; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; kmset.asm -- 2K BASIC: the key modes (placed apart for room).  KMODE: bit 0 GRPH, 1 SFT LOCK, 2 kana (one at a time),
;   3 CHANGE (stays through CR)
; C = the mode's bit: that mode, or none when it was on (as MZ-1Z001: GRPH while kana is GRPH)
KMSET:	LD	A,(KMODE)
	AND	7
	CP	C
	LD	A,0
	JR	Z,KMS1
	LD	A,C
KMS1:	LD	C,A
	LD	A,(KMODE)
	AND	8
	OR	C
	LD	(KMODE),A
	RET
