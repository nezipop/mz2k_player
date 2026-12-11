; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; datanone.asm -- 2K BASIC: no data files (taken out on 2026-12-02 to make room for MON; the user's choice).  WOPEN, ROPEN,
;   INPUT/T: typed Error 19 (as MZ-1Z001), in a program Error 63 (as a file not open); PRINT/T Error 63; CLOSE [/T] does
;   nothing (PITMAN2000 closes a file it never opened).  The old code is in the history (datafw / datafr / datafg.asm)

DFSLT:	CALL	GETC		; skip "/T"
	CP	'/'
	RET	NZ
	INC	HL
	LD	C,'T'
	JP	EXPECT
DFRUN:	LD	A,(RUNFLG)	; only in a program (typed: Error 19)
	OR	A
	RET	NZ
	LD	A,19
	JP	BERROR
STWOP:			; WOPEN, ROPEN
STROP:	CALL	DFRUN
ERR63:	LD	A,63
	JP	BERROR
STCLOS	EQU	DFSLT		; CLOSE [/T]
