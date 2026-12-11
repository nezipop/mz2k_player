; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; eval.asm -- 2K BASIC: variables, expressions, statements run one by one (PRINT, LET for now)

VALTYP	EQU	BWORK+190H	; 1: the last value: 0 number (FAC), 1 string (STRL, STRP)
STRL	EQU	BWORK+191H	; 1: string length
STRP	EQU	BWORK+192H	; 2: string address
VSP	EQU	BWORK+194H	; 2: value stack pointer
VAREND	EQU	BWORK+196H	; 2: end of the variables (they start at TXTEND)
STRTOP	EQU	BWORK+198H	; 2: the string space's bottom (it grows down from MEMTOP)
NAME	EQU	BWORK+19AH	; 2: a variable name being looked for
RELOP	EQU	BWORK+19CH	; 1: comparison: bit 0 <, bit 1 =, bit 2 >
TXTP	EQU	BWORK+19EH	; 2: the text pointer, kept while helpers use HL
VSTK	EQU	BWORK+200H	; 9 x 28: the value stack
VSTKE	EQU	BWORK+2FCH

; ---- clear the variables (RUN, CLR, NEW, a line typed in) ----
CLRVAR:	CALL	FNCLR
	LD	HL,(TXTEND)
	LD	(VAREND),HL
	LD	(ARYEND),HL
	LD	HL,(MTOPV)
	LD	(STRTOP),HL
	LD	HL,VSTK
	LD	(VSP),HL
	RET

; ---- text helpers ----
; skip spaces: A = the next character (HL on it)
GETC:	LD	A,(HL)
	CP	20H
	RET	NZ
	INC	HL
	JR	GETC
; SKCOM: after spaces a ',' is stepped over (Z = 1), anything else leaves HL (NZ)
SKCOM:	CALL	GETC
	CP	','
	RET	NZ
	INC	HL
	RET
; expect character C next (after spaces), else Error 1
EXPECT:	CALL	GETC
	CP	C
	JP	NZ,ERR1
	INC	HL
	RET
ISLET:	CP	'A'		; C = 0 when A is A-Z
	RET	C
	CP	'Z'+1
	CCF
	RET

; ---- the value stack: FAC (or a string) <-> 9-byte slots ----
PUSHV:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	HL,(VSP)
	LD	DE,VSTKE
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,PUSHVE
	EX	DE,HL
	LD	A,(VALTYP)
	LD	(DE),A
	INC	DE
	OR	A
	JR	NZ,PUSHV1
	LD	HL,FAC
	LD	BC,8
	LDIR
	JR	PUSHV2
PUSHV1:	LD	HL,STRL
	LD	BC,3
	LDIR
	INC	DE
	INC	DE
	INC	DE
	INC	DE
	INC	DE
PUSHV2:	LD	(VSP),DE
	POP	BC
	POP	DE
	POP	HL
	RET
PUSHVE:	LD	A,1		; too deep (as a syntax error for now)
	JP	BERROR
; pop into ARG (number) or STR2L / STR2P (string); A = the type
POPV:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	HL,(VSP)
	LD	DE,-9
	ADD	HL,DE
	LD	(VSP),HL
	LD	A,(HL)
	INC	HL
	PUSH	AF
	OR	A
	JR	NZ,POPV1
	LD	DE,ARG
	LD	BC,8
	LDIR
	JR	POPV2
POPV1:	LD	DE,STR2L
	LD	BC,3
	LDIR
POPV2:	POP	AF
	POP	BC
	POP	DE
	POP	HL
	RET
STR2L	EQU	BWORK+1A0H	; 1
STR2P	EQU	BWORK+1A1H	; 2

; ---- type checks ----
NUMCHK:	LD	A,(VALTYP)	; the value must be a number (else Error 4)
	OR	A
	RET	Z
ERR4:	LD	A,4
	JP	BERROR
STRCHK:	LD	A,(VALTYP)
	OR	A
	RET	NZ
	JR	ERR4

; ======================================================================
;  expressions: (HL) -> FAC / string, HL after it
; ======================================================================
EXPR:
	IF	MZ80B		; (2K BASIC 80B: the Z80 stack is 1000h-11CFh: too deep a nesting is Error 1, as SB-5520's
	PUSH	HL		;   at about 75 brackets; here about 30: before the stack reaches the code)
	LD	HL,-1060H
	ADD	HL,SP
	POP	HL
	JP	NC,ERR1
	ENDIF
	CALL	ADDX
EXPR1:	CALL	GETC
	LD	B,2		; '=' : equal
	CP	'='
	JR	Z,EXPR2
	LD	B,1
	CP	8BH		; <
	JR	Z,EXPR2
	LD	B,4
	CP	8AH		; >
	JR	Z,EXPR2
	LD	B,5
	CP	83H		; ><
	JR	Z,EXPR2
	CP	84H		; <>
	JR	Z,EXPR2
	LD	B,3
	CP	85H		; =<
	JR	Z,EXPR2
	CP	86H		; <=
	JR	Z,EXPR2
	LD	B,6
	CP	87H		; =>
	JR	Z,EXPR2
	CP	88H		; >=
	JR	Z,EXPR2
	RET
EXPR2:	INC	HL
	LD	A,B
	PUSH	AF		; the relation wanted
	CALL	PUSHV
	CALL	ADDX
	CALL	POPV		; left in ARG / STR2
	LD	B,A
	LD	A,(VALTYP)
	CP	B
	JP	NZ,ERR4
	OR	A
	JR	NZ,EXPR4
	CALL	FSWAP		; FAC = left, ARG = right
	PUSH	HL
	CALL	FCMP		; A = 1 left bigger, FFh smaller, 0 equal
	POP	HL
	JR	EXPR5
EXPR4:	CALL	SCMP		; strings: STR2 (left) vs STR (right)
EXPR5:	LD	C,4		; > : bit 2
	CP	1
	JR	Z,EXPR6
	LD	C,1		; < : bit 0
	CP	0FFH
	JR	Z,EXPR6
	LD	C,2		; = : bit 1
EXPR6:	POP	AF
	AND	C
	PUSH	HL
	JR	Z,EXPR7
	LD	HL,FMONE	; true: -1
	CALL	FLD
	JR	EXPR8
EXPR7:	CALL	FZERO
EXPR8:	XOR	A
	LD	(VALTYP),A
	POP	HL
	JR	EXPR1

; compare strings STR2 (left) with STR (right): A = 1 left bigger, FFh smaller, 0 equal
SCMP:	PUSH	HL
	LD	HL,(STR2P)
	LD	DE,(STRP)
	LD	A,(STR2L)
	LD	B,A
	LD	A,(STRL)
	LD	C,A
SCMP1:	LD	A,B
	OR	A
	JR	Z,SCMP3
	LD	A,C
	OR	A
	JR	Z,SCMPG		; right ran out: left bigger
	LD	A,(DE)
	CP	(HL)
	JR	C,SCMPG		; right byte < left byte
	JR	NZ,SCMPL
	INC	HL
	INC	DE
	DEC	B
	DEC	C
	JR	SCMP1
SCMP3:	LD	A,C		; left ran out
	OR	A
	JR	Z,SCMPE
SCMPL:	LD	A,0FFH
	POP	HL
	RET
SCMPG:	LD	A,1
	POP	HL
	RET
SCMPE:	XOR	A
	POP	HL
	RET

; + and -
ADDX:	CALL	MULX
ADDX1:	CALL	GETC
	CP	'+'
	JR	Z,ADDX2
	CP	'-'
	RET	NZ
	INC	HL
	CALL	NUMCHK
	CALL	PUSHV
	CALL	MULX
	CALL	NUMCHK
	CALL	POPV
	CALL	FSWAP		; FAC = left, ARG = right
	PUSH	HL
	CALL	FSUB
	CALL	FROUND
	CALL	FRANGE
	POP	HL
	JR	ADDX1
ADDX2:	INC	HL
	CALL	PUSHV
	CALL	MULX
	LD	A,(VALTYP)
	OR	A
	JR	NZ,ADDXS
	CALL	POPV
	OR	A
	JP	NZ,ERR4
	PUSH	HL
	CALL	FADD
	CALL	FROUND
	CALL	FRANGE
	POP	HL
	JR	ADDX1
ADDXS:	CALL	POPV		; string + string
	OR	A
	JP	Z,ERR4
	CALL	SCAT
	JR	ADDX1

; * and /
MULX:	CALL	UNARY
MULX1:	CALL	GETC
	CP	'*'
	JR	Z,MULX2
	CP	'/'
	RET	NZ
MULX2:	INC	HL
	PUSH	AF
	CALL	NUMCHK
	CALL	PUSHV
	CALL	UNARY
	CALL	NUMCHK
	CALL	POPV
	CALL	FSWAP
	POP	AF
	PUSH	HL
	CP	'*'
	JR	NZ,MULX3
	CALL	FMUL
	JR	MULX4
MULX3:	CALL	FDIV
MULX4:	CALL	FROUND
	CALL	FRANGE
	POP	HL
	JR	MULX1

; unary - and +  (-2^2 = -4 as MZ-1Z001: ^ goes first)
UNARY:	CALL	GETC
	CP	'+'
	JR	Z,UNARY1
	CP	'-'
	JR	NZ,POWX
	INC	HL
	CALL	UNARY
	CALL	NUMCHK
	JP	FNEG
UNARY1:	INC	HL
	JR	UNARY

; ^ (from the left: 2^3^2 = (2^3)^2)
POWX:	CALL	ATOM
POWX1:	CALL	GETC
	CP	'^'
	RET	NZ
	INC	HL
	CALL	NUMCHK
	CALL	PUSHV
	CALL	POWARG		; the power: signs, then one operand (2^3^2 = (2^3)^2, 2^-1 works)
	CALL	NUMCHK
	CALL	POPV
	CALL	FSWAP		; FAC = base, ARG = power
	PUSH	HL
	CALL	FPOW
	CALL	FROUND
	CALL	FRANGE
	POP	HL
	JR	POWX1

POWARG:	CALL	GETC
	CP	'+'
	JR	Z,POWAR1
	CP	'-'
	JP	NZ,ATOM
	INC	HL
	CALL	POWARG
	CALL	NUMCHK
	JP	FNEG
POWAR1:	INC	HL
	JR	POWARG
; an operand
ATOM:	CALL	GETC
	XOR	A
	LD	(VALTYP),A
	LD	A,(HL)
	CP	'.'
	JR	Z,ATNUM
	CALL	ISDIG
	JR	NC,ATNUM
	CP	22H
	JR	Z,ATSTR
	CP	'('
	JR	Z,ATPAR
	CALL	ISLET
	JR	NC,ATLET
	CP	0FFH
	JR	Z,ATPI
	CP	80H
	JR	Z,ATST		; 80h + code: a statement code used in an expression (USR( etc.)
	JP	NC,ATFN
	JP	ERR1
ATPI:	INC	HL		; FFh: pi (as MZ-1Z001 / 1Z002 / SB-5520; 2026-12-03, GOLGO 13: TO pi/2)
	PUSH	HL
	LD	HL,FPI
	CALL	FLD
	POP	HL
	RET
ATNUM:	CALL	FIN
	CALL	FROUND
	JP	FRANGE
ATPAR:	INC	HL
	CALL	EXPR
	LD	C,')'
	JP	EXPECT
ATSTR:	INC	HL		; "..." : the string in the text itself
	LD	(STRP),HL
	LD	B,0
ATSTR1:	LD	A,(HL)
	CP	0DH
	JR	Z,ATSTR2
	INC	HL
	CP	22H
	JR	Z,ATSTR2
	INC	B
	JR	ATSTR1
ATSTR2:	LD	A,B
	LD	(STRL),A
	LD	A,1
	LD	(VALTYP),A
	RET
ATST:	JP	ERR1		; (USR( INP@ etc.: later)
ATLET:	CP	'F'		; FN x( ... ): a call
	JR	NZ,ATVAR
	PUSH	HL
	INC	HL
	CALL	GETC
	CP	'N'
	JR	NZ,ATLET1
	INC	HL
	CALL	GETC
	CALL	ISLET
	JR	C,ATLET1
	POP	AF
	JP	FNCALL
ATLET1:	POP	HL
ATVAR:	CALL	GETNAME		; -> NAME, string or not
	CALL	ISTI
	JP	Z,FNTIS		; TI$: the clock
	CALL	GETC
	CP	'('
	JR	Z,ATVAR1
	CALL	FINDVAR		; -> DE = the value's place (5 bytes)
	JR	ATVAR2
ATVAR1:	CALL	ARYELEM
ATVAR2:
	LD	A,(NAME+1)
	BIT	7,A
	JR	NZ,ATVARS
	PUSH	HL
	EX	DE,HL
	CALL	FLD
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
ATVARS:	EX	DE,HL		; string variable: length, address
	LD	A,(HL)
	LD	(STRL),A
	INC	HL
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	LD	(STRP),HL
	EX	DE,HL
	LD	A,1
	LD	(VALTYP),A
	RET

; functions (one-byte codes)
ATFN:	INC	HL
	PUSH	HL
	LD	HL,FNTAB	; (code, address) entries
ATFN1:	LD	C,(HL)
	INC	C
	DEC	C
	JR	Z,ATFN3
	INC	HL
	CP	C
	JR	Z,ATFN2
	INC	HL
	INC	HL
	JR	ATFN1
ATFN2:	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	POP	HL
	PUSH	DE
	RET
ATFN3:	POP	HL
	CP	0C6H		; INT(
	JR	Z,FNINT
	CP	0C9H		; ABS(
	JR	Z,FNABS
	CP	0CAH		; SGN(
	JR	Z,FNSGN
	CP	0A8H		; PEEK(
	JP	Z,FNPEEK
	CP	0A3H		; LEN(
	JP	Z,FNLEN
	JP	ERR1
FNTAB:
	DB	0C0H
	DW	FNRND
	DB	0C1H
	DW	FNSIN
	DB	0C2H
	DW	FNCOS
	DB	0C3H
	DW	FNTAN
	DB	0C4H
	DW	FNATN
	DB	0C5H
	DW	FNEXP
	DB	0C7H
	DW	FNLOG
	DB	0C8H
	DW	FNLN
	DB	0CBH
	DW	FNSQR
	DB	0A0H
	DW	FNLEFT
	DB	0A1H
	DW	FNRIGHT
	DB	0A2H
	DW	FNMID
	DB	0A4H
	DW	FNCHR
	DB	0A5H
	DW	FNSTR
	DB	0A6H
	DW	FNASC
	DB	0A7H
	DW	FNVAL
	DB	0AAH
	DW	FNSPC
	DB	0ABH
	DW	FNSIZE
	DB	0AFH
	DW	FNSTRG
	DB	0B1H
	DW	FNCHAR
	DB	0B2H
	DW	FNCSR
	DB	0B3H
	DW	FNPOS
	DB	0B0H
	DW	FNPNT
	DB	0
; a number argument and the closing ')'
NARG:	CALL	EXPR
	CALL	NUMCHK
	LD	C,')'
	JP	EXPECT
FNINT:	CALL	NARG
	PUSH	HL
	CALL	FINT
	POP	HL
	RET
FNABS:	CALL	NARG
	XOR	A
	LD	(FACS),A
	RET
FNSGN:	CALL	NARG
	PUSH	HL
	CALL	ISZERO
	JR	Z,FNSGN1
	LD	A,(FACS)
	OR	A
	LD	HL,FONE
	JR	Z,FNSGN0
	LD	HL,FMONE
FNSGN0:	CALL	FLD
FNSGN1:	POP	HL
	RET
FNPEEK:	CALL	ADDRARG		; PEEK(ad) / PEEK($xxxx)
	PUSH	DE
	LD	C,')'
	CALL	EXPECT
	EX	(SP),HL
	LD	A,(HL)
	CALL	ATOFAC
	POP	HL
	RET
FNLEN:	CALL	EXPR
	CALL	STRCHK
	LD	C,')'
	CALL	EXPECT
	PUSH	HL
	LD	A,(STRL)
	CALL	ATOFAC
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
ERR3:	LD	A,3		; (a number out of range: number to be checked)
	JP	BERROR

; ---- string + string: a new string in the string space ----
SCAT:	PUSH	HL
	LD	A,(STR2L)
	LD	B,A
	LD	A,(STRL)
	ADD	A,B
	JP	C,ERRSTR
	LD	C,A
	CALL	SALLOC		; C bytes -> DE
	PUSH	DE
	LD	HL,(STR2P)
	LD	A,(STR2L)
	OR	A
	JR	Z,SCAT1
	LD	B,0
	PUSH	BC
	LD	C,A
	LDIR
	POP	BC
SCAT1:	LD	HL,(STRP)
	LD	A,(STRL)
	OR	A
	JR	Z,SCAT2
	PUSH	BC
	LD	C,A
	LD	B,0
	LDIR
	POP	BC
SCAT2:	POP	DE
	LD	(STRP),DE
	LD	A,C
	LD	(STRL),A
	LD	A,1
	LD	(VALTYP),A
	POP	HL
	RET
ERRSTR:	LD	A,5		; (string too long: number to be checked)
	JP	BERROR
; ======================================================================
;  variables: [name 1][name 2 (bit 7: string)][5 bytes]  from TXTEND to VAREND
;    number: the packed number; string: length, address, 0, 0
; ======================================================================
; the name at (HL): a letter, then a letter or digit, more letters / digits skipped; "$": a string -> NAME
GETNAME:CALL	GETC
	CALL	ISLET
	JP	C,ERR1
	LD	(NAME),A
	XOR	A
	LD	(NAME+1),A
	INC	HL
	LD	A,(HL)
	CALL	ISLET
	JR	NC,GETNM1
	CALL	ISDIG
	JR	C,GETNM3
GETNM1:	LD	(NAME+1),A
GETNM2:	INC	HL		; more letters / digits: skipped
	LD	A,(HL)
	CALL	ISLET
	JR	NC,GETNM2
	CALL	ISDIG
	JR	NC,GETNM2
GETNM3:	CP	'$'
	RET	NZ
	INC	HL
	LD	A,(NAME+1)
	OR	80H
	LD	(NAME+1),A
	RET
; Z = 1 when NAME is TI$ (keeps HL)
ISTI:	LD	A,(NAME)
	CP	'T'
	RET	NZ
	LD	A,(NAME+1)
	CP	'I'+80H
	RET
; find (or make) the variable NAME: -> DE = its 5 value bytes
FINDVAR:PUSH	HL
	LD	HL,(TXTEND)
FINDV1:	LD	DE,(VAREND)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,FINDV3	; not there: make it
	LD	A,(NAME)
	CP	(HL)
	JR	NZ,FINDV2
	INC	HL
	LD	A,(NAME+1)
	CP	(HL)
	DEC	HL
	JR	NZ,FINDV2
	INC	HL
	INC	HL
	EX	DE,HL
	POP	HL
	RET
FINDV2:	LD	DE,7
	ADD	HL,DE
	JR	FINDV1
FINDV3:	; HL = VAREND: 7 more bytes there (the arrays move up; below the string space)
	LD	HL,(ARYEND)
	LD	DE,7
	ADD	HL,DE
	EX	DE,HL		; DE = new ARYEND
	LD	HL,(STRTOP)
	OR	A
	SBC	HL,DE
	JP	C,ERRMEM
	LD	HL,(ARYEND)
	PUSH	DE
	LD	BC,(VAREND)
	OR	A
	SBC	HL,BC		; bytes of arrays
	LD	B,H
	LD	C,L
	LD	HL,(ARYEND)
	DEC	HL		; source last
	POP	DE
	LD	(ARYEND),DE
	DEC	DE		; dest last
	LD	A,B
	OR	C
	JR	Z,FINDV5
	LDDR
FINDV5:	LD	HL,(VAREND)
	PUSH	HL
	LD	DE,7
	ADD	HL,DE
	LD	(VAREND),HL
	POP	HL
	LD	A,(NAME)
	LD	(HL),A
	INC	HL
	LD	A,(NAME+1)
	LD	(HL),A
	INC	HL
	EX	DE,HL		; DE = the value's place: 0 (or an empty string)
	PUSH	DE
	LD	A,(NAME+1)
	BIT	7,A
	LD	A,80H		; number 0 = 80 00 00 00 00
	JR	Z,FINDV4
	XOR	A		; empty string: length 0
FINDV4:	LD	(DE),A
	INC	DE
	XOR	A
	LD	(DE),A
	INC	DE
	LD	(DE),A
	INC	DE
	LD	(DE),A
	INC	DE
	LD	(DE),A
	POP	DE
	POP	HL
	RET

; ======================================================================
;  statements
; ======================================================================
; run the statements from (HL) to the end of the line
RUNLN:	CALL	GETC
	CP	0DH
	RET	Z
	CP	':'
	JR	NZ,RUNLN1
	INC	HL
	JR	RUNLN
RUNLN1:	CALL	STMT
	CALL	GETC
	CP	0DH
	RET	Z
	CP	':'
	JP	NZ,ERR1
	INC	HL
	JR	RUNLN

; one statement at (HL)
STMT:	CP	80H
	JP	NZ,STLET0
	INC	HL
	LD	A,(HL)
	INC	HL
	PUSH	HL
	SUB	80H		; 80h-BFh (2K COLOR BASIC: -E7h): the jump table
	CP	STJTN
	JP	NC,STMTE
	ADD	A,A
	LD	E,A
	LD	D,0
	LD	HL,STJT
	ADD	HL,DE
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	POP	HL
	PUSH	DE
	RET			; to the statement (its RET goes back to the run loop)
STMTE:	POP	HL
	JP	ERR1
	IF	COLOR
STJTN	EQU	68H
	ELSE
STJTN	EQU	40H
	ENDIF
STJT:
	DW	STREM		; 80h REM
	DW	STDATA		; 81h DATA
	DW	STDEFK		; 82h DEF KEY(
	DW	ERR1		; 83h null
	DW	STREAD		; 84h READ
	DW	STLIST		; 85h LIST
	DW	STRUN		; 86h RUN
	DW	STNEW		; 87h NEW
	DW	STPRINT		; 88h PRINT
	DW	STLET		; 89h LET
	DW	STFOR		; 8Ah FOR
	DW	STIF		; 8Bh IF
	DW	ERR1		; 8Ch THEN
	DW	STGOTO		; 8Dh GOTO
	DW	STGOSUB		; 8Eh GOSUB
	DW	STRET		; 8Fh RETURN
	DW	STNEXT		; 90h NEXT
	DW	STSTOP		; 91h STOP
	DW	STEND		; 92h END
	DW	ERR1		; 93h null
	DW	STON		; 94h ON
	DW	STLOAD		; 95h LOAD
	DW	STSAVE		; 96h SAVE
	DW	ERR1		; 97h VERIFY (left out of 2K BASIC: not needed in the player. 2026-12-02)
	DW	STPOKE		; 98h POKE
	DW	STDIM		; 99h DIM
	DW	STDEFN		; 9Ah DEF FN
	DW	STINPUT		; 9Bh INPUT
	DW	STREST		; 9Ch RESTORE
	DW	STCLR		; 9Dh CLR
	DW	STMUS		; 9Eh MUSIC
	DW	STTEMP		; 9Fh TEMPO
	DW	STUSR		; A0h USR(
	DW	STWOP		; A1h WOPEN
	DW	STROP		; A2h ROPEN
	DW	STCLOS		; A3h CLOSE
	DW	STMON		; A4h MON (mon1.asm)
	DW	STLIMIT		; A5h LIMIT
	DW	STCONT		; A6h CONT
	DW	STGET		; A7h GET
	DW	STINP		; A8h INP@
	DW	STOUT		; A9h OUT@
	DW	STCURS		; AAh CURSOR
	IF	COLOR
	DW	CSET		; ABh SET
	ELSE
	DW	STSET		; ABh SET
	ENDIF
	IF	COLOR
	DW	CRSET		; ACh RESET
	ELSE
	DW	STRSET		; ACh RESET
	ENDIF
	IF	COLOR
	DW	CLINE		; ADh LINE
	ELSE
	DW	STLINE		; ADh LINE
	ENDIF
	IF	COLOR
	DW	CBLIN		; AEh BLINE
	ELSE
	DW	STBLIN		; AEh BLINE
	ENDIF
	DW	STCONS		; AFh CONSOLE
	DW	STGRPH		; B0h GRAPH
	DW	STPOS		; B1h POSITION
	IF	COLOR
	DW	CPAT		; B2h PATTERN
	ELSE
	DW	STPAT		; B2h PATTERN
	ENDIF
	DW	ERR1		; B3h AUTO (left out of 2K BASIC: not needed in the player. 2026-12-02)
	DW	ERR1		; B4h null
	DW	ERR1		; B5h IMAGE/P (left out of 2K BASIC: not needed in the player. 2026-12-02)
	DW	STCOPY		; B6h COPY/P (1 only: 2-8 left out of 2K BASIC, 2026-12-02)
	DW	STPAGE		; B7h PAGE/P
	DW	ERR1		; B8h null
	DW	STBOOT		; B9h BOOT
	DW	ERR1		; BAh KLIST (left out of 2K BASIC: not needed in the player. 2026-12-02)
	DW	ERR1		; BBh CHANGE (left out of 2K BASIC: not needed in the player. 2026-12-02)
	IF	COLOR
	DW	STCOL		; BCh COLOR
	DW	STCCOL		; BDh CCOLOR
	ELSE
	DW	ERR1		; BCh null
	DW	ERR1		; BDh null
	ENDIF
	DW	STREW		; BEh REW (back 2026-12-03)
	DW	STFAST		; BFh FAST (back 2026-12-03)
	IF	COLOR
	DW	ERR1		; C0h
	DW	ERR1		; C1h
	DW	ERR1		; C2h
	DW	ERR1		; C3h
	DW	ERR1		; C4h
	DW	ERR1		; C5h
	DW	ERR1		; C6h
	DW	ERR1		; C7h
	DW	ERR1		; C8h
	DW	ERR1		; C9h
	DW	ERR1		; CAh
	DW	ERR1		; CBh
	DW	ERR1		; CCh
	DW	ERR1		; CDh
	DW	ERR1		; CEh
	DW	ERR1		; CFh
	DW	ERR1		; D0h
	DW	ERR1		; D1h
	DW	ERR1		; D2h
	DW	ERR1		; D3h
	DW	ERR1		; D4h
	DW	ERR1		; D5h
	DW	ERR1		; D6h
	DW	ERR1		; D7h
	DW	ERR1		; D8h
	DW	ERR1		; D9h
	DW	ERR1		; DAh
	DW	ERR1		; DBh
	DW	ERR1		; DCh
	DW	ERR1		; DDh
	DW	ERR1		; DEh
	DW	ERR1		; DFh
	DW	ERR1		; E0h
	DW	ERR1		; E1h
	DW	ERR1		; E2h
	DW	ERR1		; E3h
	DW	STBOX		; E4h
	DW	STPNT		; E5h
	DW	STCIRC		; E6h
	DW	ERR1		; E7h
	ENDIF
STLET0:	CALL	ISLET
	JP	C,ERR1
STLET:	PUSH	HL		; TI$ = ...: the clock
	CALL	GETNAME
	CALL	ISTI
	JR	NZ,STLETV
	POP	AF
	JP	LETTI
STLETV:	POP	HL
	CALL	LVALUE
	LD	BC,(VAREND)	; (the right side may make a new variable: the arrays move up, LVADJ)
	PUSH	BC
	PUSH	DE
	LD	A,(NAME+1)
	PUSH	AF
	LD	C,'='
	CALL	EXPECT
	CALL	EXPR
	POP	AF
	POP	DE
	EX	(SP),HL
	CALL	LVADJ
	POP	HL
	BIT	7,A
	JR	NZ,STLETS
	CALL	NUMCHK
	PUSH	HL
	EX	DE,HL
	CALL	FST
	POP	HL
	RET
STLETS:	CALL	STRCHK
	JR	SSTORE
; DE = a variable's value bytes found when the old end of the variables was HL: an array element (at or above it)
;   moves up as much as the variables grew since (a variable first used on the right side of A(I)=... is made then,
;   as MZ-1Z001 does: M(1)=Q+1 still stores into M(1)).  Keeps AF, BC
LVADJ:	PUSH	AF
	EX	DE,HL
	OR	A
	SBC	HL,DE
	JR	C,LVADJ1	; below: a simple variable, it stays
	PUSH	HL
	LD	HL,(VAREND)
	POP	DE
	ADD	HL,DE
	EX	DE,HL
	POP	AF
	RET
LVADJ1:	ADD	HL,DE
	EX	DE,HL
	POP	AF
	RET
; store the string STR (STRL, STRP) into the string variable whose value bytes are at DE (keeps HL)
SSTORE:	PUSH	HL
	PUSH	DE
	LD	A,(STRL)
	LD	C,A
	CALL	SALLOC		; a copy in the string space (keeps it when the source changes)
	LD	HL,(STRP)
	PUSH	DE
	LD	A,C
	OR	A
	JR	Z,SSTOR1
	LD	B,0
	LDIR
SSTOR1:	POP	BC		; the copy
	POP	HL		; the variable's value bytes
	LD	A,(STRL)
	LD	(HL),A
	INC	HL
	LD	(HL),C
	INC	HL
	LD	(HL),B
	POP	HL
	RET
STREM:	LD	A,(HL)
	CP	0DH
	RET	Z
	INC	HL
	JR	STREM
STDATA:	LD	A,(HL)		; to a ':' not in quotes, or the end
	CP	0DH
	RET	Z
	CP	':'
	RET	Z
	INC	HL
	CP	22H
	JR	NZ,STDATA
STDAT1:	LD	A,(HL)
	CP	0DH
	RET	Z
	INC	HL
	CP	22H
	JR	NZ,STDAT1
	JR	STDATA
STLIST:	CALL	GETC		; LIST/P: the printer
	CP	'/'
	JP	NZ,LIST
	INC	HL
	LD	C,'P'
	CALL	GETC
	CP	C
	JP	NZ,ERR1
	JP	STLSTP
STNEW:	CALL	NEWPRG
	CALL	CLRVAR
	JP	READY

; PRINT: items with ";" (nothing between) and "," (to the next 10 columns); a newline unless it ends with ; or ,
STPRINT:CALL	GETC		; PRINT/T: a data file, PRINT/P: the printer
	CP	'/'
	JR	NZ,STPR0
	INC	HL
	CALL	GETC
	CP	'P'
	JP	Z,STPRP
	DEC	HL
	JP	ERR63		; PRINT/T: no data files (datanone.asm)
STPR0:	LD	C,1		; newline at the end?
STPR1:	CALL	GETC
	CP	0DH
	JR	Z,STPRE
	CP	':'
	JR	Z,STPRE
	CP	';'
	JR	Z,STPRSC
	CP	','
	JR	Z,STPRCM
	CP	0A9H		; TAB(n)
	JR	Z,STPRTB
	PUSH	BC
	CALL	EXPR
	POP	BC
	LD	A,(VALTYP)
	OR	A
	JR	NZ,STPRS
	PUSH	HL
	PUSH	BC
	CALL	FOUT
	LD	DE,NUMBUF
	CALL	MSG
	CALL	PSEQ
	POP	BC
	POP	HL
	LD	C,1
	JR	STPR1
STPRS:	PUSH	HL		; a string
	PUSH	BC
	LD	HL,(STRP)
	LD	A,(STRL)
	OR	A
	JR	Z,STPRS2
	LD	B,A
STPRS1:	LD	A,(HL)
	CALL	PRNT
	INC	HL
	DJNZ	STPRS1
STPRS2:	CALL	PSEQ
	POP	BC
	POP	HL
	LD	C,1
	JR	STPR1
STPRSC:	INC	HL
	LD	C,0
	JR	STPR1
STPRCM:	INC	HL		; to the next multiple of 10 columns
	PUSH	HL
STPRC1:	LD	A,20H
	CALL	PRNT
	CALL	GETCOL
	OR	A
	JR	Z,STPRC2
	LD	B,10
STPRC3:	SUB	B
	JR	Z,STPRC2
	JR	NC,STPRC3
	JR	STPRC1
STPRC2:	CALL	PSEQ
	POP	HL
	LD	C,0
	JR	STPR1
STPRE:	LD	A,C
	OR	A
	RET	Z
	JP	LETNL
STPRTB:	INC	HL		; TAB(n): up to column n (TABN, tabn.asm)
	CALL	NARG
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	JP	TABN
STPRT2:	CALL	PSEQ
	POP	HL
	LD	C,0
	JP	STPR1
