; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; printer3.asm -- 2K BASIC: COPY/P (placed apart for room).  COPY/P 2-8 (the graphics) are left out of 2K BASIC:
;   Error 1 (not needed in the player; 2026-12-02).  COPY/P 1 is kept (SPY 0011 uses it)

; COPY/P n: one digit (as MZ-1Z001: COPY/P 25 copies 2, then Error 1).  ESC 3 ESC 4 first (also before Error 1 when it is
;   not a digit; nothing written: Error 1 alone).  1 = the characters on the screen, each row padded with spaces;
;   2-8 = the graphics, the pages (n - 1: bit 0 page 1 ...) on top of each other (GCOPY, printer5.asm); 0, 9: nothing
STCOPY:	CALL	GETC
	CP	0DH
	JP	Z,ERR1
	CP	':'
	JP	Z,ERR1
	IF	MZ80B		; (SB-5520: not)
	ELSE
	PUSH	HL
	CALL	LSEQ
	POP	HL
	ENDIF
	LD	A,(HL)
	SUB	'0'
	JP	C,ERR1
	CP	10
	JP	NC,ERR1
	INC	HL
	DEC	A
	JR	Z,STCOPT
	IF	MZ80B		; (SB-5520: 1-4, else Error 1)
	CP	4
	JP	NC,ERR1
	ELSE
	CP	8
	RET	NC
	ENDIF
	JP	ERR1		; (COPY/P 2-8: left out)
STCOPT:
	PUSH	HL
	CALL	LLETNL
	LD	A,0		; row
STCOP1:	PUSH	AF
	CALL	ROWADR
	LD	A,(WIDTH)
	LD	B,A
STCOP2:	CALL	VOPEN
	LD	A,(HL)
	CALL	VCLOSE
	OR	A
	JR	NZ,STCOP3
	LD	A,20H
STCOP3:	CALL	LOUT
	INC	HL
	DJNZ	STCOP2
	CALL	LLETNL
	POP	AF
	INC	A
	CP	ROWS
	JR	C,STCOP1
	POP	HL
	RET
