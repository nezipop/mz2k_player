; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; printer.asm -- 2K BASIC: PRINT/P, LIST/P, PAGE/P, IMAGE/P, COPY/P 1 (the bytes as MZ-1Z001 sends them, seen from outside)
;   While PDEV = 1, PRNT and LETNL go to the printer: characters 20h- as they are, the control codes MZ-1Z001 turns into
;   the printer's (CHR$(5) form feed ...), the others dropped; each item ends with ESC 3 ESC 4; a new line is that and LF.

PDEV	EQU	BWORK+1EAH	; 1: 1 = PRINT / LIST go to the printer
PCOL	EQU	BWORK+1EBH	; 1: the printer's column (for "," and TAB)

; a byte to the printer (port FFh data, FEh bit 7 strobe; bit 0 busy).  BREAK while it waits: Error 65
LOUT:	PUSH	AF
LOUT1:	IN	A,(0FEH)
	RRA
	JR	NC,LOUT2
	CALL	BRKEY
	JR	NZ,LOUT1
	CALL	BRKUP
	LD	A,65
	JP	BERROR
LOUT2:	POP	AF
	OUT	(0FFH),A
	PUSH	AF		; (A kept: LIST/P looks at it after PRNT, for the string's closing quote)
	LD	A,80H
	OUT	(0FEH),A
	XOR	A
	OUT	(0FEH),A
	POP	AF
	RET
; PRNT while PDEV = 1 (A = the character; registers kept)
LPRNT:	PUSH	HL
	PUSH	BC
	CP	20H
	JR	C,LPRN2
	CALL	LOUT
	LD	HL,PCOL
	INC	(HL)
	JR	LPRN9
LPRN2:	LD	HL,LPCTL	; control codes: (code, count, bytes) ...
LPRN3:	LD	B,(HL)
	INC	HL
	INC	B
	JR	Z,LPRN9		; (FFh: the table's end: dropped)
	DEC	B
	LD	C,(HL)
	INC	HL
	CP	B
	JR	Z,LPRN4
	LD	B,0
	ADD	HL,BC
	JR	LPRN3
LPRN4:	LD	B,C
LPRN5:	LD	A,(HL)
	INC	HL
	CALL	LOUT
	DJNZ	LPRN5
LPRN9:	POP	BC
	POP	HL
	RET
LPCTL:	DB	5,1,0CH, 6,5,14H,12H,1BH,02H,0CH, 16,2,1BH,02H, 17,2,1BH,00H
	DB	18,1,0EH, 19,1,14H, 20,1,0FH, 21,1,12H, 0FFH
; the end of an item: ESC 3 ESC 4 (PDEV = 1 only)
PSEQ:	LD	A,(PDEV)
	OR	A
	RET	Z
LSEQ:	LD	A,1BH
	CALL	LOUT
	LD	A,3
	CALL	LOUT
	LD	A,1BH
	CALL	LOUT
	LD	A,4
	JP	LOUT
