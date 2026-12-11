; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; kpic.asm -- 2K BASIC: the control-picture mode (placed apart for room).  SHIFT+GRPH (code 0Eh) turns it on / off (KMODE bit 4;
;   CR ends it; the cursor shows as with GRPH).  While it is on, a key that types a control code (00h-1Fh: the cursor keys, CLR, HOME,
;   DEL, INST, TAB, F1-F10, GRPH, ...) puts the code's picture on the screen and does not act (as a string in a program holds it);
;   BREAK and CR are as always.  Pressing SHIFT+GRPH also clears GRPH / SFT LOCK / kana (GRPH goes down a moment before SHIFT).
; A = the key from KWAIT, called from GETLK2: used up -> on at GETLK (the call's return dropped); else back with A as it was
KPIC:	CP	0EH
	JR	NZ,KPIC1
	LD	A,(KMODE)
	XOR	10H
	AND	18H
	LD	(KMODE),A
	POP	AF
	JP	GETLK
KPIC1:	CP	20H
	RET	NC
	CP	0BH
	RET	Z
	CP	0DH
	RET	Z
	PUSH	AF
	LD	A,(KMODE)
	AND	10H
	JR	Z,KPIC2
	POP	AF
	CALL	PRNTQ
	POP	AF
	JP	GETLK
KPIC2:	POP	AF
	OR	A
	RET
