; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; run.asm -- 2K BASIC: running a program: RUN, GOTO, GOSUB / RETURN, IF, FOR / NEXT, ON, END, STOP, CONT,
;   READ / DATA / RESTORE, CLR.  Messages and error numbers as MZ-1Z001 (manual table A.2, and seen):
;   "*Error n in line", "*STOP IN line", "*Break in line" (SHIFT + BREAK)

RUNFLG	EQU	BWORK+1B0H	; 1: 0 = a typed line, 1 = running the program
CURLIN	EQU	BWORK+1B1H	; 2: the line running
CURPTR	EQU	BWORK+1B3H	; 2: its address
CSP	EQU	BWORK+1B5H	; 2: the control stack (FOR / GOSUB) pointer
CONTP	EQU	BWORK+1B7H	; 2: CONT: the text pointer (0 = cannot continue)
CONTL	EQU	BWORK+1B9H	; 2: CONT: the line's address
DATAP	EQU	BWORK+1BBH	; 2: READ: the next DATA item (0 = look for a DATA from the start)
NFOR	EQU	BWORK+1BDH	; 1: FORs open
NGOSUB	EQU	BWORK+1BEH	; 1: GOSUBs open
FORVAR	EQU	BWORK+1BFH	; 2: FOR / NEXT: the variable's value address

CSBASE	EQU	BWORK+44CH	; 2: FOR / GOSUB frames from here (the top of the BASIC's memory, MTOPV) ...
CSEND	EQU	BWORK+44EH	; 2: ... up to here (the LIMIT: 184 bytes, as MZ-1Z001 keeps there)
; frames (growing up): GOSUB: text ptr, line addr, 'G'  (5)
;                      FOR: var addr, limit (5), step (5), text ptr, line addr, 'F'  (17)

; ---- clear the run state (RUN, CLR, a line typed in) ----
CLRRUN:	LD	HL,(CSBASE)
	LD	(CSP),HL
	XOR	A
	LD	(NFOR),A
	LD	(NGOSUB),A
	LD	HL,0
	LD	(DATAP),HL
	RET

; ======================================================================
;  the run loop: HL = the text pointer
; ======================================================================
EXEC:	CALL	GETC
	CP	0DH
	JR	Z,EXEOL
	CP	':'
	JR	NZ,EXEC1
	INC	HL
	JR	EXEC
EXEC1:	CALL	STMT
	CALL	GETC
	CP	0DH
	JR	Z,EXEOL
	CP	':'
	JP	NZ,ERR1
	INC	HL
	JR	EXEC
; the end of a line: a typed line is done; in a program, on to the next line
EXEOL:	LD	A,(RUNFLG)
	OR	A
	JP	Z,READY
	LD	HL,(CURPTR)
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
GOLINE:	LD	A,(HL)		; HL = a line: run it (the end mark: the program ends)
	INC	HL
	OR	(HL)
	DEC	HL
	JP	Z,ENDRUN
	LD	(CURPTR),HL
	INC	HL
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	INC	HL
	LD	(CURLIN),DE
	; SHIFT + BREAK stops the program
	CALL	BRKEY
	JR	NZ,EXEC
	LD	A,11
	CALL	KROW
	AND	4
	JR	Z,EXEC
	CALL	BRKUP
	CALL	CONTB
	JR	BRKMSG
ENDRUN:	XOR	A
	LD	(RUNFLG),A
	JP	READY
; a statement stopped by BREAK (HL = the text to CONT from): "*Break in L", or "*Break" for a typed line
PBREAK:	LD	A,(RUNFLG)
	OR	A
	JR	Z,PBRK1
	CALL	CONTB
	JR	BRKMSG
PBRK1:	CALL	MONNL
	LD	DE,MBRK0
	CALL	MSG
	CALL	LETNL
	CALL	BELL
	JP	READY
; "*Break in L" and a beep
BRKMSG:	CALL	BELL
	JR	STOPMSG
MBREAK:	DB	"*Break in ",0DH
MSTOP:	DB	"*STOP IN ",0DH

; ---- END / STOP / CONT ----
STEND:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	XOR	A
	LD	(RUNFLG),A
	CALL	CONTSV	; (CONT after END: the next statement, as many BASICs; to be checked)
	JP	READY
; CONTB / CONTSV: where CONT goes on (HL = the text) kept; CONTB also puts the Break message in DE
CONTB:	LD	DE,MBREAK
CONTSV:	LD	(CONTP),HL
	LD	HL,(CURPTR)
	LD	(CONTL),HL
	RET
STSTOP:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	CONTSV
	LD	DE,MSTOP
STOPMSG:LD	A,(CSRX)
	OR	A
	CALL	NZ,LETNL
	CALL	MSG
	LD	HL,(CURLIN)
	CALL	PRNUM
	CALL	LETNL
	XOR	A
	LD	(RUNFLG),A
	JP	READY
STCONT:	LD	HL,(CONTP)
	LD	A,H
	OR	L
	LD	A,17
	JP	Z,BERROR
	LD	DE,(CONTL)
	LD	(CURPTR),DE
	EX	DE,HL
	INC	HL
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	LD	(CURLIN),HL
	EX	DE,HL
	LD	A,1
	LD	(RUNFLG),A
	JP	EXEC

; ---- RUN [line] ----
STRUN:	CALL	CLRVAR
	CALL	CLRRUN
	LD	A,1
	LD	(RUNFLG),A
	LD	HL,0
	LD	(CONTP),HL
	POP	AF		; (not back to the run loop: start afresh)
	CALL	GETC		; (HL is still the text pointer: POP AF dropped the return address only)
	CALL	ISDIG
	JR	NC,STRUN1
	LD	HL,(TXTTAB)	; (no program: a beep, as MZ-1Z001)
	LD	A,H
	OR	L
	CALL	Z,BELL
	LD	HL,TXTTAB
	JP	GOLINE
STRUN1:	CALL	GETLNO
	JP	C,ERR1
	CALL	FINDLN
	JP	NZ,ERR16
	JP	GOLINE

; ---- GOTO / GOSUB ----
; the line number at (HL) -> HL = that line (Error 16 if there is none)
LINEARG:CALL	GETC
	CALL	ISDIG
	JP	C,ERR1
	CALL	GETLNO
	JP	C,ERR1
	PUSH	HL
	CALL	FINDLN
	POP	DE		; DE = after the number
	JP	NZ,ERR16
	RET
ERR16:	LD	A,16
	JP	BERROR
STGOTO:	CALL	LINEARG
STGOTO1:POP	AF		; drop the return to the run loop
	LD	A,1		; (a GOTO typed in starts the program there)
	LD	(RUNFLG),A
	JP	GOLINE
STGOSUB:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	LINEARG		; HL = the line, DE = the text after the number
; GOSUB to line HL, coming back to text DE
GOSUBTO:LD	A,(NGOSUB)
	CP	15
	LD	A,10
	JP	NC,BERROR
	PUSH	HL
	LD	HL,(CSP)	; frame: text ptr, line addr, 'G'
	PUSH	DE
	LD	DE,5
	CALL	CSROOM
	POP	DE
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	DE,(CURPTR)
	LD	A,(RUNFLG)
	OR	A
	JR	NZ,STGOS1
	LD	DE,0		; GOSUB typed in: back to the typed line (line addr 0)
STGOS1:	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	(HL),'G'
	INC	HL
	LD	(CSP),HL
	LD	HL,NGOSUB
	INC	(HL)
	POP	HL
	JP	STGOTO1
; room for DE more bytes on the control stack (HL = CSP)
CSROOM:	PUSH	HL
	ADD	HL,DE
	LD	DE,(CSEND)
	OR	A
	SBC	HL,DE
	POP	HL
	RET	C
	JP	ERRMEM
STRET:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	LD	HL,(CSP)	; drop FOR frames down to the newest GOSUB frame
STRET1:	LD	DE,(CSBASE)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	LD	A,14
	JP	Z,BERROR
	DEC	HL
	LD	A,(HL)
	CP	'G'
	JR	Z,STRET2
	LD	DE,-16		; a FOR frame (17 bytes): to its start
	ADD	HL,DE
	JR	STRET1
STRET2:	LD	DE,-4		; the GOSUB frame's start
	ADD	HL,DE
	LD	(CSP),HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; DE = text ptr
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; HL = line addr
	PUSH	DE
	PUSH	HL
	CALL	CSCOUNT
	POP	HL
	POP	DE
	LD	A,H
	OR	L
	JR	NZ,STRET3
	XOR	A		; back into a typed line
	LD	(RUNFLG),A
	EX	DE,HL
	RET
STRET3:	LD	(CURPTR),HL
	INC	HL
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	LD	(CURLIN),HL
	EX	DE,HL
	RET

; ---- IF cond THEN statements / THEN line / GOTO line ----
STIF:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	EXPR
	LD	A,(VALTYP)
	OR	A
	JR	NZ,STIF0	; (a string: true if not empty)
	CALL	ISZERO
	JR	STIF1
STIF0:	LD	A,(STRL)
	OR	A
STIF1:	JR	Z,STIFNO
	CALL	GETC
	CP	80H
	JP	NZ,ERR1
	INC	HL
	LD	A,(HL)
	INC	HL
	CP	8DH		; GOTO
	JP	Z,STGOTO
	CP	8EH		; GOSUB (MZ-1Z001 takes IF ... GOSUB too)
	JP	Z,STGOSUB
	CP	8CH		; THEN
	JP	NZ,ERR1
	CALL	GETC
	CALL	ISDIG
	JP	NC,STGOTO	; THEN line
	POP	AF		; THEN statements: on with the run loop from here
	JP	EXEC
STIFNO:	LD	A,(HL)		; false: the rest of the line is skipped
	CP	0DH
	RET	Z
	CP	22H
	JR	Z,STIFQ
	INC	HL
	JR	STIFNO
STIFQ:	INC	HL
STIFQ1:	LD	A,(HL)
	CP	0DH
	RET	Z
	INC	HL
	CP	22H
	JR	NZ,STIFQ1
	JR	STIFNO

; ---- ON n GOTO / GOSUB lines ----
STON:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	LD	A,H
	LD	B,L		; B = n
	POP	HL
	JP	C,ERR3
	OR	A
	JP	NZ,ERR3
	CALL	GETC
	CP	80H
	JP	NZ,ERR1
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	C,A		; 8Dh GOTO / 8Eh GOSUB
	CP	8DH
	JR	Z,STON1
	CP	8EH
	JP	NZ,ERR1
STON1:	LD	A,B
	OR	A
	JR	Z,STONX		; 0: the next statement
STON2:	DEC	B
	JR	Z,STON4		; this one
	CALL	GETC		; skip a number and the ','
	CALL	ISDIG
	JP	C,ERR1
	CALL	GETLNO
	CALL	GETC
	CP	','
	JR	NZ,STONX	; fewer numbers than n: the next statement
	INC	HL
	JR	STON2
STON4:	LD	A,C
	CP	8DH
	JP	Z,STGOTO
	CALL	LINEARG		; GOSUB: comes back after the whole list
	PUSH	HL
	EX	DE,HL
STON5:	CALL	GETC
	CP	','
	JR	NZ,STON6
	INC	HL
	CALL	GETC
	CALL	GETLNO
	JR	STON5
STON6:	EX	DE,HL		; DE = after the list
	POP	HL
	JP	GOSUBTO
STONX:	CALL	GETC		; skip the rest of the list
	CP	0DH
	RET	Z
	CP	':'
	RET	Z
	INC	HL
	JR	STONX

; ---- FOR v = a TO b [STEP c] ----
STFOR:	CALL	GETNAME
	LD	A,(NAME+1)
	BIT	7,A
	JP	NZ,ERR4
	CALL	FINDVAR
	LD	(FORVAR),DE
	LD	C,'='
	CALL	EXPECT
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	LD	HL,(FORVAR)
	CALL	FST
	POP	HL
	; the same variable's FOR (and those inside it) goes
	PUSH	HL
	CALL	FORFIND
	JR	NZ,STFOR1
	LD	(CSP),HL
	CALL	CSCOUNT
STFOR1:	POP	HL
	CALL	GETC
	CP	9EH		; TO
	JP	NZ,ERR1
	INC	HL
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	LD	HL,FPK2		; the limit
	CALL	FST
	POP	HL
	PUSH	HL
	LD	HL,FONE
	CALL	FLD
	POP	HL
	CALL	GETC
	CP	9FH		; STEP
	JR	NZ,STFOR2
	INC	HL
	CALL	EXPR
	CALL	NUMCHK
STFOR2:	LD	A,(NFOR)
	CP	15
	LD	A,11
	JP	NC,BERROR
	LD	A,(NFOR)
	INC	A
	LD	(NFOR),A
	PUSH	HL
	LD	HL,(CSP)
	LD	DE,17
	CALL	CSROOM
	LD	DE,(FORVAR)
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	EX	DE,HL		; DE = the frame
	LD	HL,FPK2		; limit
	LD	BC,5
	LDIR
	EX	DE,HL
	PUSH	HL
	CALL	FST		; step
	POP	HL
	LD	DE,5
	ADD	HL,DE
	POP	DE		; text ptr (after the FOR statement)
	PUSH	DE
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	DE,(CURPTR)
	LD	A,(RUNFLG)
	OR	A
	JR	NZ,STFOR3
	LD	DE,0
STFOR3:	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	(HL),'F'
	INC	HL
	LD	(CSP),HL
	POP	HL
	RET
; find the FOR frame of FORVAR (newest first; GOSUB frames stop the search) -> Z = 1, HL = the frame's start
FORFIND:LD	HL,(CSP)
FORFN1:	LD	DE,(CSBASE)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	Z,FORFN9
	DEC	HL
	LD	A,(HL)
	INC	HL
	CP	'F'
	JR	NZ,FORFN9
	LD	DE,-17
	ADD	HL,DE
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	DEC	HL
	PUSH	HL
	LD	HL,(FORVAR)
	OR	A
	SBC	HL,DE
	POP	HL
	RET	Z
	JR	FORFN1
FORFN9:	OR	1
	RET
; recount NFOR / NGOSUB from the control stack (after frames were dropped)
CSCOUNT:LD	HL,(CSP)
	LD	BC,0		; B = FORs, C = GOSUBs
CSCNT1:	LD	DE,(CSBASE)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	Z,CSCNT3
	DEC	HL
	LD	A,(HL)
	INC	HL
	CP	'G'
	JR	Z,CSCNT2
	INC	B
	LD	DE,-17
	ADD	HL,DE
	JR	CSCNT1
CSCNT2:	INC	C
	LD	DE,-5
	ADD	HL,DE
	JR	CSCNT1
CSCNT3:	LD	A,B
	LD	(NFOR),A
	LD	A,C
	LD	(NGOSUB),A
	RET

; ---- NEXT [v [, w ...]] ----
NXTTXT	EQU	BWORK+1C2H	; 2
FRM	EQU	BWORK+1C4H	; 2: the FOR frame's start
STNEXT:	CALL	GETC
	CALL	ISLET
	JR	NC,STNXV
	PUSH	HL		; no name: the newest FOR
	LD	HL,(CSP)
	LD	DE,(CSBASE)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	Z,STNXE
	DEC	HL
	LD	A,(HL)
	CP	'F'
	JR	NZ,STNXE
	LD	DE,-16
	ADD	HL,DE		; the frame's start
	JR	STNX2
STNXE:	LD	A,13
	JP	BERROR
STNXV:	CALL	GETNAME
	CALL	FINDVAR
	LD	(FORVAR),DE
	PUSH	HL
	CALL	FORFIND
	JR	NZ,STNXE
STNX2:	LD	(FRM),HL
	POP	HL
	LD	(NXTTXT),HL
	LD	HL,(FRM)
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	LD	(FORVAR),DE
	LD	HL,(FRM)	; var += step
	LD	DE,7
	ADD	HL,DE
	CALL	FLDA
	LD	HL,(FORVAR)
	CALL	FLD
	CALL	FADD
	CALL	FROUND
	CALL	FRANGE
	LD	HL,(FORVAR)
	CALL	FST
	LD	HL,(FRM)	; compare with the limit (FAC is still the variable)
	INC	HL
	INC	HL
	CALL	FLDA
	CALL	FCMP		; A = var vs limit
	LD	B,A
	LD	HL,(FRM)
	LD	DE,7
	ADD	HL,DE
	LD	A,(HL)		; the step's sign: bit 7 = 1 plus (or 0)
	AND	80H
	LD	A,B
	JR	NZ,STNX3
	NEG
STNX3:	CP	1
	JR	Z,STNXOUT	; past the limit
	LD	HL,(FRM)	; again: back to the FOR's text
	LD	DE,12
	ADD	HL,DE
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; text
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; line addr
	LD	A,H
	OR	L
	JR	Z,STNX4		; a FOR typed in
	LD	(CURPTR),HL
	INC	HL
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	LD	(CURLIN),HL
STNX4:	EX	DE,HL
	RET
STNXOUT:LD	HL,(FRM)	; drop this frame (and any inside it)
	LD	(CSP),HL
	CALL	CSCOUNT
	LD	HL,(NXTTXT)
	CALL	SKCOM
	RET	NZ
	JP	STNEXT

; ---- READ v, ... / RESTORE [line] ----
STREST:	CALL	GETC
	CALL	ISDIG
	JR	NC,STRES2
	LD	DE,0
	LD	(DATAP),DE
	XOR	A
	LD	(DATAL),A
	RET
STRES2:	CALL	LINEARG		; RESTORE line: READ looks for DATA from that line
	LD	(DATAP),HL
	LD	A,1
	LD	(DATAL),A
	EX	DE,HL
	RET
DATAL	EQU	BWORK+452H	; 1: DATAP is a line address to look from (1) / a pointer into a DATA (0)

STREAD:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	LVALUE
	PUSH	HL
	LD	HL,(VAREND)	; (DATA X+1 may make a new variable: LVADJ)
	PUSH	HL
	PUSH	DE
	CALL	NEXTDATA	; -> HL on the item
	LD	A,(NAME+1)
	BIT	7,A
	JR	NZ,STRDS
	CALL	GETC		; a number item: an expression (MZ-1Z001: DATA 1+1 reads 2); empty = 0
	CP	','
	JR	Z,STRDN0
	CP	0DH
	JR	Z,STRDN0
	CP	22H		; "5" read as a number (as MZ-1Z001)
	JR	Z,STRDNQ
	CALL	EXPR
	CALL	NUMCHK
	JR	STRDN1
STRDNQ:	INC	HL
	PUSH	HL
	CALL	FIN
	CALL	FROUND
	CALL	FRANGE
	POP	HL
STRDQ2:	LD	A,(HL)		; on to after the closing quote
	CP	0DH
	JR	Z,STRDN1
	INC	HL
	CP	22H
	JR	NZ,STRDQ2
	CALL	DATENQ
	JR	STRDN2
STRDN0:	CALL	FZERO
STRDN1:	CALL	DATEND
STRDN2:	POP	DE
	EX	(SP),HL
	CALL	LVADJ
	POP	HL
	PUSH	HL
	EX	DE,HL
	CALL	FST
	POP	HL
	JR	STRD9
GSTR:	CALL	GETC		; a string item: "..." or up to ',' / the end -> STRP, STRL, HL after it (READ and INPUT)
	CP	22H
	JR	NZ,GSTR1
	INC	HL
	LD	(STRP),HL
	LD	B,0
GSTRQ:	LD	A,(HL)
	CP	0DH
	JR	Z,GSTR4
	INC	HL
	CP	22H
	JR	Z,GSTR4
	INC	B
	JR	GSTRQ
GSTR1:	LD	(STRP),HL
	LD	B,0
GSTR3:	LD	A,(HL)
	CP	','
	JR	Z,GSTR4
	CP	0DH
	JR	Z,GSTR4
	INC	HL
	INC	B
	JR	GSTR3
GSTR4:	LD	A,B
	LD	(STRL),A
	RET
STRDS:	CALL	GSTR
	CALL	DATENQ
	POP	DE		; the variable
	POP	BC		; (the old end of the variables: no expression here)
	PUSH	HL
	CALL	SSTORE
	POP	HL
STRD9:	LD	(DATAP),HL
	XOR	A
	LD	(DATAL),A
	POP	HL
	CALL	SKCOM
	RET	NZ
	JP	STREAD
; after an item: skip spaces; must be ',' (stays after it), ':' / end (the DATA is used up)
DATEND:	CALL	GETC
	CP	','
	JR	NZ,DATEN1
	INC	HL
	RET
DATEN1:	CP	0DH		; (MZ-1Z001: ':' after an item is Error 4 too)
	RET	Z
	LD	A,4		; (bad data: Error 4 Data type)
	JP	BERROR
; after a string item (or a quoted one): ',' is skipped; ':' / the end: the DATA is used up (HL stays there);
;   anything else starts the next item at once (MZ-1Z001: DATA "AB"X,1 reads "AB", then "X"; DATA "A":PRINT ... ends at ':')
DATENQ:	CALL	SKCOM
	RET	NZ
	RET
; -> HL on the next DATA item (Error 24 when there is none)
NEXTDATA:
	LD	HL,(DATAP)
	LD	A,H
	OR	L
	JR	Z,NXTD0
	LD	A,(DATAL)
	OR	A
	JR	NZ,NXTD1	; a line to look from
	LD	A,(HL)		; inside a DATA: after ',' -> the next item; at the end / ':' (after a quoted item) -> look on
	CP	0DH
	JR	Z,NXTD2
	CP	':'
	JR	Z,NXTD2
	RET
NXTD0:	LD	HL,TXTTAB
NXTD1:	; HL = a line: look for 80h 81h (DATA) from its body
	LD	A,(HL)
	INC	HL
	OR	(HL)
	DEC	HL
	LD	A,24
	JP	Z,BERROR
	PUSH	HL
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	JR	NXTD3
NXTD2:	; at the end of a DATA's items: look on in this line, then the next lines
	PUSH	HL		; (a marker: the line is found by walking from the text)
	CALL	LINEOF		; -> DE = the line holding HL
	POP	HL
	PUSH	DE
NXTD3:	LD	A,(HL)
	CP	0DH
	JR	Z,NXTD5
	CP	22H
	JR	Z,NXTDQ
	CP	80H
	JR	Z,NXTD4
	INC	HL
	JR	NXTD3
NXTD4:	INC	HL
	LD	A,(HL)
	INC	HL
	CP	81H
	JR	NZ,NXTD3
	POP	AF		; found a DATA: HL on its first item
	CALL	GETC
	RET
NXTDQ:	INC	HL
NXTDQ1:	LD	A,(HL)
	CP	0DH
	JR	Z,NXTD5
	INC	HL
	CP	22H
	JR	NZ,NXTDQ1
	JR	NXTD3
NXTD5:	POP	HL		; the next line
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	JR	NXTD1
; the line that holds address HL -> DE
LINEOF:	EX	DE,HL
	LD	HL,TXTTAB
LINEO1:	PUSH	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; next line
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	Z,LINEO2
	JR	C,LINEO3	; next <= target: go on
	JR	NC,LINEO2	; next > target: this one
LINEO3:	POP	AF
	JR	LINEO1
LINEO2:	POP	DE
	RET

; ---- CLR ----
STCLR:	PUSH	HL
	CALL	CLRVAR
	CALL	CLRRUN
	POP	HL
	RET
