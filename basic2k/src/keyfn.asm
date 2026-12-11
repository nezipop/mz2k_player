; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; keyfn.asm -- 2K BASIC: GET, DEF FN / FN calls (placed in the monitor area's free room)

; ======================================================================
;  GET v: the key down now (none: 0 / ""); a number variable takes the digits 0-9 only (other keys: 0).
;    Only a key newly pressed counts, unless (GETMOD) = 0: then the key held counts each time
; ======================================================================
GLAST	EQU	BWORK+3F0H	; 1: the key GET saw last
GETCH	EQU	BWORK+3F1H	; 1: its character as a string
STGET:	CALL	LVALUE
	PUSH	HL
	PUSH	DE
	CALL	GETKY
	LD	B,A
	LD	A,(GETMOD)
	OR	A
	LD	A,B
	JR	Z,STGET1
	LD	A,(GLAST)
	CP	B
	LD	A,B
	LD	(GLAST),A
	JR	NZ,STGET1
	XOR	A		; the same key as before: none
STGET1:	POP	DE
	LD	B,A
	LD	A,(NAME+1)
	BIT	7,A
	JR	NZ,STGETS
	LD	A,B		; a number: '0'-'9' -> 0-9, else 0
	SUB	'0'
	JR	C,STGET2
	CP	10
	JR	C,STGET3
STGET2:	XOR	A
STGET3:	PUSH	DE
	CALL	ATOFAC
	POP	HL
	CALL	FST
	POP	HL
	RET
STGETS:	LD	A,B		; a string: the key's character, or ""
	LD	HL,GETCH
	LD	(HL),A
	LD	(STRP),HL
	OR	A
	JR	Z,STGET4
	LD	A,1
STGET4:	LD	(STRL),A
	POP	HL
	JP	SSTORE

; ======================================================================
;  DEF FNx(p) = expression / FNx(a): x and p one letter each (p a number variable).  The definition keeps where the
;  expression is in the program; a typed DEF's expression is copied (to FNTXT).  CLR (and RUN) forgets them.
;  A call sets p to a for the expression and puts p back after; at most 6 calls inside each other (Error 12)
; ======================================================================
DFNTAB	EQU	BWORK+3F4H	; 26 x 3: the parameter's letter (0 = not defined), where the expression is
FNDEP	EQU	BWORK+442H	; 1: calls inside each other now
FNTP	EQU	BWORK+443H	; 2: FNTXT's free place
FNTXT	EQU	12E0H		; 32: typed DEFs' expressions (4E10h- is the data file's buffer)
FNTXTE	EQU	1300H
FNCLR:	PUSH	HL
	PUSH	BC
	LD	HL,DFNTAB
	LD	B,26*3+1	; (and FNDEP)
FNCLR1:	LD	(HL),0
	INC	HL
	DJNZ	FNCLR1
	LD	HL,FNTXT
	LD	(FNTP),HL
	POP	BC
	POP	HL
	RET
; the letter at HL (after spaces) -> HL = its DFNTAB entry, text past it in DE
FNLET:	CALL	GETC
	CALL	ISLET
	JP	C,ERR1
	INC	HL
	EX	DE,HL
	SUB	'A'
	LD	L,A
	ADD	A,A
	ADD	A,L
	LD	L,A
	LD	H,0
	LD	BC,DFNTAB
	ADD	HL,BC
	RET
STDEFN:	CALL	FNLET		; DEF FN x ( p ) =
	PUSH	HL
	EX	DE,HL
	LD	C,'('
	CALL	EXPECT
	CALL	GETC
	CALL	ISLET
	JP	C,ERR1
	LD	B,A
	INC	HL
	LD	C,')'
	CALL	EXPECT
	LD	C,'='
	CALL	EXPECT
	CALL	GETC
	EX	(SP),HL		; the entry; the expression's start on the stack
	LD	(HL),B
	INC	HL
	POP	DE
	LD	A,(RUNFLG)
	OR	A
	JR	NZ,STDEF2
	PUSH	HL		; typed: copy the expression (to the statement's end) to FNTXT
	EX	DE,HL
	LD	DE,(FNTP)
	PUSH	DE
STDEF1:	LD	A,(HL)		; (the copy ends with 0Dh)
	CP	0DH
	JR	Z,STDEF3
	CP	':'
	JR	Z,STDEF3
	LD	(DE),A
	INC	HL
	INC	DE
	LD	A,D
	CP	13H		; (FNTXTE: 1300h)
	JP	NC,ERRMEM
	JR	STDEF1
STDEF3:	JR	STDEF4		; (0CEEh is the monitor's CLS entry: the code goes on after it)
	DS	0CEEH-$
	IF	MZ80B
	JP	CLS		; 0CEEh
	ELSE
	JP	SCLS		; 0CEEh: clear the whole screen, the cursor to the scrolling area's top (as MZ-1Z001; GOLGO 13 calls it)
	ENDIF
STDEF4:	LD	A,0DH
	LD	(DE),A
	INC	DE
	LD	(FNTP),DE
	POP	DE		; the copy
	EX	(SP),HL
	LD	(HL),E
	INC	HL
	LD	(HL),D
	POP	HL
	JP	STDATA		; (on to the statement's end)
STDEF2:	LD	(HL),E		; in the program: where it is
	INC	HL
	LD	(HL),D
	EX	DE,HL
	JP	STDATA
; FN x (a): HL on x
FNCALL:	CALL	FNLET
	LD	A,(HL)
	OR	A
	JP	Z,ERR15		; not defined
	LD	C,A		; the parameter
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	PUSH	HL		; the expression
	PUSH	BC
	EX	DE,HL
	LD	C,'('
	CALL	EXPECT
	CALL	EXPR
	CALL	NUMCHK
	LD	C,')'
	CALL	EXPECT
	POP	BC
	LD	A,(FNDEP)	; (MZ-1Z001 takes 5 inside each other; the 6th is Error 12)
	CP	5
	JP	NC,ERR12
	INC	A
	LD	(FNDEP),A
	PUSH	HL		; the text after the call
	LD	A,(NAME)	; (NAME as it was: the caller may still need it)
	PUSH	AF
	LD	A,(NAME+1)
	PUSH	AF
	LD	A,C
	LD	(NAME),A
	XOR	A
	LD	(NAME+1),A
	CALL	FINDVAR		; DE = the parameter's value
	POP	AF
	LD	(NAME+1),A
	POP	AF
	LD	(NAME),A
	LD	HL,-6		; its old value onto the stack (5 bytes in 6)
	ADD	HL,SP
	LD	SP,HL
	PUSH	DE
	EX	DE,HL
	LD	BC,5
	LDIR
	POP	HL		; the argument into it
	PUSH	HL
	CALL	FST
	POP	DE		; DE = the parameter
	LD	HL,6+2		; the expression: under the old value and the text pointer
	ADD	HL,SP
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	PUSH	DE
	CALL	EXPR
	POP	DE
	LD	HL,0		; the old value back
	ADD	HL,SP
	LD	BC,5
	LDIR
	LD	HL,6
	ADD	HL,SP
	LD	SP,HL
	POP	HL		; the text after the call
	POP	BC		; (the expression)
	LD	A,(FNDEP)
	DEC	A
	LD	(FNDEP),A
	RET
ERR12:	LD	A,12
	JP	BERROR
ERR15:	LD	A,15
	JP	BERROR

; ======================================================================
;  DEF KEY(k) = text (k 1-10, else Error 1; the text is the rest of the line as typed)
; ======================================================================
STDEFK:	CALL	BYTEARG
	DEC	A
	CP	10
	JP	NC,ERR1
	LD	B,A		; 0-9
	LD	C,')'
	CALL	EXPECT
	LD	C,'='
	CALL	EXPECT
	PUSH	HL		; the new text
	LD	DE,LINEBUF	; the table made again in LINEBUF
	LD	HL,DKTAB
	LD	C,0
DKEY1:	LD	A,C
	CP	B
	JR	NZ,DKEY3
	EX	(SP),HL		; this key: the new text
	PUSH	HL
DKEY2:	LD	A,(HL)
	CP	0DH
	JR	Z,DKEY2E
	LD	(DE),A
	INC	HL
	INC	DE
	JR	DKEY2
DKEY2E:	LD	A,0DH
	LD	(DE),A
	INC	DE
	POP	HL
	EX	(SP),HL
DKEY4:	LD	A,(HL)		; (past the old text)
	INC	HL
	CP	0DH
	JR	NZ,DKEY4
	JR	DKEY5
DKEY3:	LD	A,(HL)		; another key: as it was
	LD	(DE),A
	INC	HL
	INC	DE
	CP	0DH
	JR	NZ,DKEY3
DKEY5:	INC	C
	LD	A,C
	CP	10
	JR	C,DKEY1
	PUSH	DE		; too long for the table: Error 6
	EX	DE,HL
	LD	DE,LINEBUF+160+1
	OR	A
	SBC	HL,DE
	POP	DE
	JP	NC,ERRMEM
	LD	HL,LINEBUF
	LD	DE,DKTAB
	LD	BC,160
	LDIR
	POP	HL		; on to the line's end
DKEY6:	LD	A,(HL)
	CP	0DH
	RET	Z
	INC	HL
	JR	DKEY6

; forget the DEF FNs whose expression is in the program (it moved); typed ones (copied below 1300h) stay
FNPRG:	PUSH	HL
	PUSH	BC
	LD	HL,DFNTAB
	LD	B,26
FNPRG1:	LD	C,L		; (the entry: letter, place low, place high)
	INC	HL
	INC	HL
	LD	A,(HL)		; the place's high byte: 13h and up = in the program
	INC	HL
	CP	13H
	JR	C,FNPRG2
	PUSH	HL
	DEC	HL
	DEC	HL
	DEC	HL
	LD	(HL),0
	POP	HL
FNPRG2:	DJNZ	FNPRG1
	POP	BC
	POP	HL
	RET
