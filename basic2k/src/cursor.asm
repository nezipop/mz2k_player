; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; cursor.asm -- 2K BASIC: the cursor's blink while a key is awaited (placed apart for room)
;   As MZ-1Z001 / MZ-1Z002 (seen from outside): the cell under the cursor shows character 1Fh, or 93h while GRPH, SHIFT
;   LOCK or kana is on, and its own character in turn, each about 0.33 s; shown at once when the wait starts (after a key)
CBLN	EQU	446		; KWAIT's rounds in 0.33 s (measured; BRKEY reads key row 3: 472 before it did)
; the cursor on <-> off, shown at (HL); BC = the rounds to the next change.  Keeps HL, DE
CBLINK:	LD	BC,CBLN
	LD	A,(CSRON)
	XOR	1
	LD	(CSRON),A
	JR	Z,CBL2
	LD	A,(KMODE)
	AND	17H		; (bit 4: the control-picture mode: shown as GRPH is)
	LD	A,1FH
	JR	Z,CBL3
	LD	A,93H
	JR	CBL3
CBL2:	LD	A,(CSRCH)
CBL3:	CALL	VOPEN
	LD	(HL),A
	CALL	VCLOSE
	RET
