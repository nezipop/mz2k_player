; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; tabn.asm -- 2K BASIC: PRINT's TAB(n) (placed apart for room).  As MZ-1Z001 and SB-5520 are seen to do: on the screen
;   the cursor moves right without writing (past the row's end on into the next row: TAB(45) from column 2 ends at
;   column 5 of the next row); not back when it is past n already.  To the printer: spaces.  L = n
TABN:	CALL	GETCOL
	SUB	L
	JR	NC,TABNX
	LD	B,A		; - the moves
TABN1:	LD	A,(PDEV)
	OR	A
	LD	A,' '
	JR	NZ,TABN2
	LD	A,3		; (cursor right)
TABN2:	CALL	PRNT
	INC	B
	JR	NZ,TABN1
TABNX:	JP	STPRT2
