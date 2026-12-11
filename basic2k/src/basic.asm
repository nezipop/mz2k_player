; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; basic.asm -- 2K BASIC: the line store, typing in (crunching to the codes), LIST, NEW, errors
;   Included by 2kbasic.asm.  The codes and the line format are as MZ-1Z001's (basic2k/NOTES.md).

	IF	MZ80B
TXTTAB	EQU	515CH			; the program (SB-5520's place)
	ELSE
TXTTAB	EQU	545CH+SHIFT		; the program
	ENDIF
MEMTOP	EQU	0FE48H		; the program's room ends here (MZ-1Z001: "43500 Bytes")
LIMMAX	EQU	0FF00H		; LIMIT MAX: 184 bytes below it are for FOR / GOSUB

; ---- the BASIC's own work area (5000h-545Bh: not seen used by machine code; to be checked) ----
	IF	MZ80B
CRBUF	EQU	1000H		; 256: a line in codes (2K BASIC 80B: in the monitor's work area; the line typed is at BWORK+5)
	ELSE
CRBUF	EQU	BWORK		; 256: a line in codes
	ENDIF
TXTEND	EQU	BWORK+100H	; 2: after the program's 00 00
LINENO	EQU	BWORK+102H	; 2: the line number typed
LSTFROM	EQU	BWORK+104H	; 2: LIST from
LSTTO	EQU	BWORK+106H	; 2: LIST to
RAWQ	EQU	BWORK+108H	; 1: crunching DATA: in quotes
WHERE	EQU	BWORK+10AH	; 2: STORE: where the line goes
OLDEND	EQU	BWORK+10CH	; 2: STORE: the end before

; ======================================================================
;  the command loop
; ======================================================================
BSTART:	CALL	RNDRST
	LD	DE,LIMMAX
	CALL	SETLIM
	CALL	NEWPRG
	CALL	CLRVAR
	CALL	CLRRUN
	LD	HL,0
	LD	(CONTP),HL
	LD	DE,BANNER
	CALL	MSGNL
	LD	DE,MBYTES
	CALL	MSGNL
	LD	DE,MCOPY
	CALL	MSGNL
READY:	LD	SP,STACKT
	XOR	A
	LD	(MONF),A	; (MON's J 1300 comes here)
	LD	(RUNFLG),A
	LD	(PDEV),A
	LD	A,(CSRX)	; (a new line first when the cursor is not at a row's start)
	OR	A
	CALL	NZ,LETNL
	LD	DE,MREADY
	CALL	MSG
	CALL	LETNL
MAIN:	LD	SP,STACKT
	LD	DE,LINEBUF
	LD	A,LINEMAX
	LD	(GETLN),A
	CALL	GETL
	LD	HL,LINEBUF
	LD	A,(HL)
	CP	0BH		; BREAK: the line dropped
	JR	Z,MAIN
	CALL	SKIPSP
	CP	0DH
	JR	Z,MAIN
	CALL	ISDIG
	JR	C,IMMED
	CALL	GETLNO		; -> DE = the number (C = 1: too big)
	JP	C,ERR1
	LD	A,D
	OR	E
	JR	Z,IMMED		; line 0: run what follows (MZ-1Z001 answers Ready)
	LD	(LINENO),DE
	CALL	SKIPSP
	LD	DE,CRBUF
	CALL	CRUNCH
	CALL	STORE
	CALL	CLRRUN		; (the variables stay, as MZ-1Z001)
	LD	HL,0
	LD	(CONTP),HL
	JR	MAIN
IMMED:	LD	DE,CRBUF
	CALL	CRUNCH
	XOR	A
	LD	(RUNFLG),A
	LD	HL,CRBUF
	JP	EXEC

MBYTES:
	IF	COLOR
	DB	" 39148 Bytes",0DH	; (MZ-1Z002)
	ELSE
	IF	MZ80B
	DB	" 44268 Bytes",0DH	; (SB-5520)
	ELSE
	IF	SD
	DB	" 43244 Bytes",0DH	; (2K BASIC SD: its program starts 100h higher, 545Ch + 100h; FE48h - 555Ch)
	ELSE
	DB	" 43500 Bytes",0DH
	ENDIF
	ENDIF
	ENDIF

; ======================================================================
;  small helpers
; ======================================================================
SKIPSP:	LD	A,(HL)		; skip spaces: -> A = (HL)
	CP	20H
	RET	NZ
	INC	HL
	JR	SKIPSP
ISDIG:	CP	'0'		; C = 0 when A is a digit
	RET	C
	CP	'9'+1
	CCF
	RET

; a line number from (HL): digits, spaces between them skipped (as MZ-1Z001: "10 1" is 101) -> DE, C = 1 over 65535
GETLNO:	LD	DE,0
GETLN1:	LD	A,(HL)
	CP	20H
	JR	Z,GETLN2
	CALL	ISDIG
	CCF
	RET	NC		; (C was 1 = not a digit: done, C = 0)
	PUSH	HL
	LD	H,D		; DE = DE * 10 + digit
	LD	L,E
	ADD	HL,HL
	JR	C,GETLNE
	ADD	HL,HL
	JR	C,GETLNE
	ADD	HL,DE
	JR	C,GETLNE
	ADD	HL,HL
	JR	C,GETLNE
	SUB	'0'
	LD	E,A
	LD	D,0
	ADD	HL,DE
	JR	C,GETLNE
	EX	DE,HL
	POP	HL
GETLN2:	INC	HL
	JR	GETLN1
GETLNE:	POP	HL
	SCF
	RET

; HL unsigned -> decimal on the screen
PRNUM:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	B,0		; digits printed so far
	LD	DE,10000
	CALL	PRNUM1
	LD	DE,1000
	CALL	PRNUM1
	LD	DE,100
	CALL	PRNUM1
	LD	DE,10
	CALL	PRNUM1
	LD	A,L
	ADD	A,'0'
	CALL	PRNT
	POP	BC
	POP	DE
	POP	HL
	RET
PRNUM1:	LD	A,'0'-1
PRNUM2:	INC	A
	OR	A
	SBC	HL,DE
	JR	NC,PRNUM2
	ADD	HL,DE
	CP	'0'
	JR	NZ,PRNUM3
	INC	B
	DEC	B
	RET	Z		; a leading zero: not printed
PRNUM3:	INC	B
	JP	PRNT

; ======================================================================
;  errors: "*Error n" (in a program: " in line") then Ready
; ======================================================================
ERR1:	LD	A,1
BERROR:	LD	SP,STACKT
	LD	HL,VSTK	; an expression left half done: empty the value stack (its strings are free again)
	LD	(VSP),HL
	PUSH	AF
	XOR	A
	LD	(PDEV),A
	CALL	MONNL
	LD	DE,MERR
	CALL	MSG
	POP	AF
	LD	L,A
	LD	H,0
	CALL	PRNUM
	LD	A,(RUNFLG)
	OR	A
	JR	Z,BERR1
	LD	DE,MIN
	CALL	MSG
	LD	HL,(CURLIN)
	CALL	PRNUM
BERR1:	CALL	LETNL
	CALL	BELL		; (MZ-1Z001 beeps at errors and at BREAK)
	JP	READY
MIN:	DB	" in ",0DH
MERR:	DB	"*Error ",0DH

; ======================================================================
;  crunching: (HL) typed text up to 0Dh -> (DE) with the codes
; ======================================================================
CRUNCH:	LD	A,(HL)
	CP	0DH
	JR	Z,CREND
	CP	22H
	JR	Z,CRSTR
	CP	'?'
	JR	NZ,CRKW
	LD	A,80H		; ? = PRINT
	LD	(DE),A
	INC	DE
	LD	A,88H
	LD	(DE),A
	INC	DE
	INC	HL
	JR	CRUNCH
CREND:	LD	(DE),A
	RET
CRSTR:	LD	(DE),A		; a string: as it is, to the closing quote
	INC	DE
	INC	HL
	LD	A,(HL)
	CP	0DH
	JR	Z,CREND
	CP	22H
	JR	NZ,CRSTR
	LD	(DE),A
	INC	DE
	INC	HL
	JR	CRUNCH
; a keyword here?  TOKTAB: longest first
CRKW:	PUSH	DE
	LD	DE,TOKTAB
CRKW1:	LD	A,(DE)
	OR	A
	JR	Z,CRNOKW
	LD	B,A		; B = length and bit 7 (two code bytes)
	AND	7FH
	LD	C,A
	INC	DE
	PUSH	HL
	PUSH	DE
CRKW2:	LD	A,(DE)
	CP	(HL)
	JR	NZ,CRKW3
	INC	DE
	INC	HL
	DEC	C
	JR	NZ,CRKW2
	; matched: HL = after the name, DE = the code
	POP	AF		; (drop the saved DE)
	POP	AF		; (drop the saved HL)
	LD	A,(DE)
	LD	C,A		; C = the code
	POP	DE
	BIT	7,B
	JR	Z,CRKW4
	LD	A,80H
	LD	(DE),A
	INC	DE
CRKW4:	LD	A,C
	LD	(DE),A
	INC	DE
	BIT	7,B
	JR	Z,CRUNCH
	CP	80H		; REM: the rest as it is
	JR	Z,CRREM
	CP	82H		; DEF KEY(: as DATA (as it is to a ':' not in quotes)
	JR	Z,CRDATA
	CP	81H		; DATA: as it is to a ':' not in quotes
	JR	Z,CRDATA
	JR	CRUNCH
CRKW3:	POP	DE		; not this one: the next entry
	POP	HL
	LD	A,B
	AND	7FH
	ADD	A,E
	LD	E,A
	JR	NC,CRKW5
	INC	D
CRKW5:	INC	DE		; (over the code byte)
	JR	CRKW1
CRNOKW:	POP	DE		; no keyword: the character as it is
	LD	A,(HL)
	LD	(DE),A
	INC	DE
	INC	HL
	JR	CRUNCH
CRREM:	LD	A,(HL)
	LD	(DE),A
	INC	DE
	INC	HL
	CP	0DH
	JR	NZ,CRREM
	RET
CRDATA:	XOR	A
	LD	(RAWQ),A
CRDAT1:	LD	A,(HL)
	CP	0DH
	JR	Z,CREND
	CP	22H
	JR	NZ,CRDAT2
	LD	A,(RAWQ)
	XOR	1
	LD	(RAWQ),A
	LD	A,22H
	JR	CRDAT3
CRDAT2:	CP	':'
	JR	NZ,CRDAT3
	LD	A,(RAWQ)
	OR	A
	LD	A,':'
	JR	Z,CRDAT4	; the DATA ends: on with the codes
CRDAT3:	LD	(DE),A
	INC	DE
	INC	HL
	JR	CRDAT1
CRDAT4:	LD	(DE),A
	INC	DE
	INC	HL
	JP	CRUNCH

; ======================================================================
;  the program store
; ======================================================================
NEWPRG:	LD	HL,TXTTAB
	XOR	A
	LD	(HL),A
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(TXTEND),HL
	RET

; find line DE: -> HL = the line, or the first line after it (or the end mark); Z = 1 when found
FINDLN:	LD	HL,TXTTAB
FINDL1:	LD	A,(HL)
	INC	HL
	OR	(HL)
	DEC	HL
	JR	Z,FINDNO	; the end mark
	PUSH	HL
	INC	HL
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; HL = this line's number
	OR	A
	SBC	HL,DE		; this - wanted
	POP	HL
	RET	Z		; found
	JR	NC,FINDNO	; past it
	LD	A,(HL)		; next line
	INC	HL
	LD	H,(HL)
	LD	L,A
	JR	FINDL1
FINDNO:	OR	1		; Z = 0
	RET

; store CRBUF as line (LINENO): replaces a line of that number; an empty body deletes it
STORE:	LD	DE,(LINENO)
	CALL	FINDLN
	JR	NZ,STOR2
	; delete the old line: move what follows down over it
	PUSH	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; DE = next line
	DEC	HL
	EX	DE,HL		; HL = from (the next line), DE = to (this line)
	PUSH	HL
	OR	A
	SBC	HL,DE
	LD	(OLDEND),HL	; (the line's size)
	LD	HL,(ARYEND)	; the variables and arrays move too (MZ-1Z001 keeps them)
	POP	BC
	PUSH	BC
	OR	A
	SBC	HL,BC		; bytes from the next line to the arrays' end
	LD	B,H
	LD	C,L
	POP	HL
	LD	A,B
	OR	C
	JR	Z,STOR1
	LDIR
STOR1:	LD	HL,(OLDEND)
	CALL	NEGHL
	CALL	MOVVAR
	POP	HL
STOR2:	LD	(WHERE),HL
	LD	A,(CRBUF)	; an empty body: done
	CP	0DH
	JP	Z,RELINK
	LD	HL,CRBUF	; size = 4 + body (with the 0Dh)
	LD	BC,4
STOR3:	LD	A,(HL)
	INC	HL
	INC	BC
	CP	0DH
	JR	NZ,STOR3
	LD	HL,(ARYEND)	; everything from the line's place to the arrays' end moves up
	LD	(OLDEND),HL
	ADD	HL,BC
	JP	C,ERRMEM
	LD	DE,(STRTOP)
	OR	A
	SBC	HL,DE
	JP	NC,ERRMEM
	PUSH	BC
	LD	H,B
	LD	L,C
	CALL	MOVVAR		; (TXTEND, VAREND, ARYEND + size)
	POP	BC
	LD	HL,(ARYEND)
	DEC	HL
	EX	DE,HL		; DE = new end - 1
	LD	HL,(OLDEND)
	LD	BC,(WHERE)
	OR	A
	SBC	HL,BC		; bytes to move up
	LD	B,H
	LD	C,L
	LD	HL,(OLDEND)
	DEC	HL		; HL = old end - 1
	LD	A,B
	OR	C
	JR	Z,STOR5
	LDDR
STOR5:	LD	HL,(WHERE)	; write the line: link (RELINK sets it), number, body
	INC	HL
	INC	HL
	LD	DE,(LINENO)
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	EX	DE,HL
	LD	HL,CRBUF
STOR6:	LD	A,(HL)
	LD	(DE),A
	INC	HL
	INC	DE
	CP	0DH
	JR	NZ,STOR6
; make every line's link point at the next line (each line: link, number, body up to 0Dh)
RELINK:	LD	HL,TXTTAB
RELNK1:	PUSH	HL
	LD	DE,(TXTEND)
	DEC	DE
	DEC	DE		; the end mark's place
	OR	A
	SBC	HL,DE
	POP	HL
	RET	NC		; at the end mark
	PUSH	HL
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	LD	A,0DH
	LD	BC,0
	CPIR			; HL = after the 0Dh = the next line
	EX	DE,HL
	POP	HL
	LD	(HL),E
	INC	HL
	LD	(HL),D
	EX	DE,HL
	JR	RELNK1

; the program's end, the variables and the arrays moved by HL bytes; DEF FNs defined in the program forgotten
MOVVAR:	PUSH	HL
	LD	DE,(TXTEND)
	ADD	HL,DE
	LD	(TXTEND),HL
	POP	HL
	PUSH	HL
	LD	DE,(VAREND)
	ADD	HL,DE
	LD	(VAREND),HL
	POP	HL
	LD	DE,(ARYEND)
	ADD	HL,DE
	LD	(ARYEND),HL
	JP	FNPRG
NEGHL:	LD	A,H
	CPL
	LD	H,A
	LD	A,L
	CPL
	LD	L,A
	INC	HL
	RET
ERRMEM:	LD	A,6		; Memory capacity
	JP	BERROR

; ======================================================================
;  LIST [from][-[to]]
; ======================================================================
LIST:	LD	DE,0
	LD	(LSTFROM),DE
	DEC	DE
	LD	(LSTTO),DE
	CALL	SKIPSP
	CALL	ISDIG
	JR	C,LIST1
	CALL	GETLNO
	JP	C,ERR1
	LD	(LSTFROM),DE
	LD	(LSTTO),DE
	CALL	SKIPSP
LIST1:	CP	'-'
	JR	NZ,LIST3
	INC	HL
	LD	DE,0FFFFH
	LD	(LSTTO),DE
	CALL	SKIPSP
	CALL	ISDIG
	JR	C,LIST3
	CALL	GETLNO
	JP	C,ERR1
	LD	(LSTTO),DE
LIST3:	LD	A,(PDEV)	; on the screen: from a new line (after LOAD:LIST, PRINT "A";:LIST)
	OR	A
	JR	NZ,LIST3A
	CALL	MONNL
LIST3A:	LD	DE,(LSTFROM)
	CALL	FINDLN
LIST4:	LD	A,(HL)		; at the end mark: done
	INC	HL
	OR	(HL)
	DEC	HL
	JP	Z,READY
LIST4X:	CALL	BRKEY
	JR	Z,LIST4B
	LD	A,3		; SPACE down: wait (BREAK still stops)
	CALL	KROW
	AND	2
	JR	NZ,LIST4X
LIST5:	PUSH	HL
	INC	HL
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; DE = the number
	INC	HL
	PUSH	HL
	LD	HL,(LSTTO)
	OR	A
	SBC	HL,DE
	POP	HL
	JR	C,LIST9		; past "to"
	LD	A,20H
	CALL	PRNT
	EX	DE,HL
	CALL	PRNUM
	EX	DE,HL
	LD	A,20H
	CALL	PRNT
	CALL	LSTLN		; the body
	CALL	PSEQ
	CALL	LETNL
	POP	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	JR	LIST4
LIST9:	POP	HL
	JP	READY
LIST4B:	CALL	BRKUP
	JP	READY

; print a line's body from (HL) up to 0Dh, the codes as their names
LSTLN:	LD	A,(HL)
	INC	HL
	CP	0DH
	RET	Z
	CP	22H
	JR	Z,LSTQ
	CP	80H
	JR	C,LSTCH
	JR	NZ,LSTFN
	LD	A,(HL)		; 80h + code: a statement
	INC	HL
	CP	80H+STJTN
	JR	NC,LSTLN	; (no names past BFh; 2K COLOR BASIC: E7h)
	SUB	80H
	JR	C,LSTLN
	LD	D,A		; D: 0 REM / 1 DATA = their text goes raw after the name (kana are not names); 2 or more: no
	PUSH	HL
	LD	HL,STNAME
	JR	LSTNM
LSTFN:	SUB	80H		; one byte: a function / operator
	LD	D,2
	PUSH	HL
	LD	HL,FNNAME
LSTNM:	ADD	A,A
	ADD	A,L
	LD	L,A
	JR	NC,LSTNM1
	INC	H
LSTNM1:	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	OR	H
	JR	Z,LSTNM3	; no name: nothing (as MZ-1Z001 shows nothing much)
LSTNM2:	LD	A,(HL)
	AND	7FH
	CALL	PRNT
	BIT	7,(HL)
	INC	HL
	JR	Z,LSTNM2
LSTNM3:	POP	HL
	LD	A,D
	CP	2
	JR	NC,LSTLN
	JP	LSTRAW		; (lstraw.asm: in the free room before GETLN)
LSTCH:	CALL	PRNT
	JR	LSTLN
LSTQ:	CALL	PRNTQ		; a string: as it is
LSTQ1:	LD	A,(HL)
	CP	0DH
	RET	Z
	INC	HL
	CALL	PRNTQ
	CP	22H
	JR	NZ,LSTQ1
	JR	LSTLN
