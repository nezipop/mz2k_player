; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; func.asm -- 2K BASIC: arrays (DIM), string functions, the string space's garbage collection, INPUT, POKE, USR,
;   INP@, OUT@, hex addresses ($xxxx).  Behaviour as MZ-1Z001 is seen to do (basic2k/NOTES.md)

ARYEND	EQU	BWORK+1C6H	; 2: the arrays are from VAREND to here
DIMN	EQU	BWORK+1C8H	; 1: DIM: dimensions
DIMS	EQU	BWORK+1C9H	; 2 x 4: DIM / an element: the sizes or indices (up to 4 dimensions)
ASIZE	EQU	BWORK+1D2H	; 2
GCLIM	EQU	BWORK+1D4H	; 2: GC: strings below this are not moved yet
GCTOP	EQU	BWORK+1D6H	; 2: GC: the new top
GCBEST	EQU	BWORK+1D8H	; 2: GC: the highest string found
GCLEN	EQU	BWORK+1DAH	; 1
INPCOL	EQU	BWORK+1DBH	; 1: INPUT: the column the answer starts at
INPTXT	EQU	BWORK+1DCH	; 2: INPUT: the program text pointer
INPP	EQU	BWORK+1DEH	; 2: INPUT: the answer pointer (0 = ask again)

; ======================================================================
;  an address / a port: "$" + hex digits, or a number expression -> HL (0-65535)
; ======================================================================
ADDRARG:CALL	GETC
	CP	'$'
	JR	NZ,ADDRA2
	INC	HL
	LD	DE,0
ADDRA1:	LD	A,(HL)
	CALL	HEX
	JR	C,ADDRA3
	EX	DE,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	OR	L
	LD	L,A
	EX	DE,HL
	INC	HL
	JR	ADDRA1
ADDRA3:	RET			; HL = text pointer, DE = value
ADDRA2:	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	BIT	7,H		; (FTOI gives minus numbers as minus: not an address)
	JR	Z,ADDRA4
	LD	A,(FACS)
	OR	A
	JP	NZ,ERR3
ADDRA4:	EX	DE,HL		; DE = value
	POP	HL
	RET
; ADDRARG leaves: HL = the text pointer, DE = the value

; a number 0-255 -> A (Error 3 outside)
BYTEARG:CALL	ADDRARG
	LD	A,D
	OR	A
	JP	NZ,ERR3
	LD	A,E
	RET

; ======================================================================
;  arrays: [name 1][name 2 (bit 7 string)][entry size 2][dims 1][size (index max + 1) 2 x dims][5 bytes x elements]
; ======================================================================
; find array NAME -> HL = its entry, Z = 1 found
FINDARY:LD	HL,(VAREND)
FINDA1:	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,FINDA9
	LD	A,(NAME)
	CP	(HL)
	JR	NZ,FINDA2
	INC	HL
	LD	A,(NAME+1)
	CP	(HL)
	DEC	HL
	JR	NZ,FINDA2
	INC	HL		; the same name with another number of dimensions is another array (MZ-1Z001: M(1) and
	INC	HL		;  M(3,3) both live; BLACK ONION DIMs both)
	INC	HL
	INC	HL
	LD	A,(DIMN)
	CP	(HL)
	DEC	HL
	DEC	HL
	DEC	HL
	DEC	HL
	RET	Z
FINDA2:	INC	HL
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	DEC	HL
	DEC	HL
	DEC	HL
	ADD	HL,DE
	JR	FINDA1
FINDA9:	OR	1
	RET

; the indices "(i [, j ...])" at (HL) -> DIMN, DIMS (each 0-65535, minus: Error 3)
GETIDX:	LD	C,'('
	CALL	EXPECT
	XOR	A
	LD	(DIMN),A
GETIX1:	LD	A,(DIMN)	; an index may hold another array (M(K(1),3)): keep ours across it
	LD	DE,(DIMS)
	LD	BC,(DIMS+2)
	PUSH	AF
	PUSH	DE
	PUSH	BC
	CALL	EXPR
	CALL	NUMCHK
	POP	BC
	POP	DE
	POP	AF
	LD	(DIMN),A
	LD	(DIMS),DE
	LD	(DIMS+2),BC
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	BIT	7,H
	JR	Z,GETIX2
	LD	A,(FACS)	; (minus)
	OR	A
	JP	NZ,ERR3
GETIX2:	EX	DE,HL
	LD	A,(DIMN)
	CP	2		; 1 or 2 dimensions (a third index: Error 1, as MZ-1Z001)
	JP	NC,ERR1
	LD	HL,DIMS
	ADD	A,A
	ADD	A,L
	LD	L,A
	JR	NC,GETIX3
	INC	H
GETIX3:	LD	(HL),E
	INC	HL
	LD	(HL),D
	LD	HL,DIMN
	INC	(HL)
	POP	HL
	CALL	GETC
	CP	','
	JR	NZ,GETIX4
	INC	HL
	JR	GETIX1
GETIX4:	LD	C,')'
	JP	EXPECT

; GETIDX keeping NAME (the indices may use other variables)
GETIDXN:LD	DE,(NAME)
	PUSH	DE
	CALL	GETIDX
	POP	DE
	LD	(NAME),DE
	RET
; an array element: NAME set, HL at "(" -> DE = the element's 5 bytes (Error 7: no such array / out of range)
ARYELEM:CALL	GETIDXN
	PUSH	HL
	CALL	FINDARY
	LD	A,7
	JP	NZ,BERROR
	INC	HL
	INC	HL
	INC	HL
	INC	HL		; dims
	LD	A,(DIMN)
	CP	(HL)
	LD	A,7
	JP	NZ,BERROR
	LD	B,(HL)
	INC	HL		; the sizes
	LD	DE,0		; offset (elements)
	LD	IX,DIMS
ARYEL1:	PUSH	BC
	LD	C,(HL)
	INC	HL
	LD	B,(HL)
	INC	HL		; BC = this size
	PUSH	HL
	; index < size ?
	LD	L,(IX+0)
	LD	H,(IX+1)
	OR	A
	SBC	HL,BC
	LD	A,7
	JP	NC,BERROR
	; offset = offset * size + index
	PUSH	BC
	EX	DE,HL		; HL = offset
	CALL	MUL16		; HL = HL * BC
	LD	E,(IX+0)
	LD	D,(IX+1)
	ADD	HL,DE
	EX	DE,HL
	POP	BC
	INC	IX
	INC	IX
	POP	HL
	POP	BC
	DJNZ	ARYEL1
	; HL = the elements' start; element = HL + offset * 5
	PUSH	HL
	LD	H,D
	LD	L,E
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,DE
	POP	DE
	ADD	HL,DE
	EX	DE,HL
	POP	HL
	RET
; HL = HL * BC (16 bits)
MUL16:	PUSH	DE
	EX	DE,HL
	LD	HL,0
	LD	A,16
MUL161:	ADD	HL,HL
	EX	DE,HL
	ADD	HL,HL
	EX	DE,HL
	JR	NC,MUL162
	ADD	HL,BC
MUL162:	DEC	A
	JR	NZ,MUL161
	POP	DE
	RET

; ---- DIM name(sizes) [, ...] ----
STDIM:	CALL	GETNAME
	CALL	GETIDXN
	PUSH	HL
	CALL	FINDARY
	JR	NZ,STDIM3
	; it exists: bigger than before is Error 7; the same or smaller: nothing
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	LD	A,(DIMN)
	CP	(HL)
	LD	A,7
	JP	NZ,BERROR
	LD	B,(HL)
	INC	HL
	LD	IX,DIMS
STDIM1:	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	INC	HL		; DE = old size
	PUSH	HL
	LD	L,(IX+0)
	LD	H,(IX+1)	; new max index
	OR	A
	SBC	HL,DE
	LD	A,7
	JP	NC,BERROR
	POP	HL
	INC	IX
	INC	IX
	DJNZ	STDIM1
	JP	STDIM9
STDIM3:	; make it at ARYEND: count the elements
	LD	A,(DIMN)
	LD	B,A
	LD	IX,DIMS
	LD	HL,1
STDIM4:	LD	E,(IX+0)
	LD	D,(IX+1)
	INC	DE		; size = max index + 1
	LD	(IX+0),E
	LD	(IX+1),D
	LD	C,E
	PUSH	BC
	LD	B,D
	CALL	MUL16
	POP	BC
	INC	IX
	INC	IX
	DJNZ	STDIM4
	; bytes = 5 + 2 * dims + 5 * elements
	LD	D,H
	LD	E,L
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,DE
	LD	A,(DIMN)
	ADD	A,A
	ADD	A,5
	LD	E,A
	LD	D,0
	ADD	HL,DE
	LD	(ASIZE),HL
	LD	DE,(ARYEND)
	ADD	HL,DE
	JP	C,ERRMEM
	PUSH	HL
	LD	DE,(STRTOP)
	OR	A
	SBC	HL,DE
	POP	HL
	JP	NC,ERRMEM
	LD	DE,(ARYEND)
	LD	(ARYEND),HL
	EX	DE,HL		; HL = the entry
	LD	A,(NAME)
	LD	(HL),A
	INC	HL
	LD	A,(NAME+1)
	LD	(HL),A
	INC	HL
	LD	DE,(ASIZE)
	LD	(HL),E
	INC	HL
	LD	(HL),D
	INC	HL
	LD	A,(DIMN)
	LD	(HL),A
	INC	HL
	LD	B,A
	LD	DE,DIMS
STDIM5:	LD	A,(DE)
	LD	(HL),A
	INC	HL
	INC	DE
	LD	A,(DE)
	LD	(HL),A
	INC	HL
	INC	DE
	DJNZ	STDIM5
	; the elements: number 0 (80 00 00 00 00) / empty string (00 ...)
	LD	A,(NAME+1)
	AND	80H
	XOR	80H		; number: 80h, string: 00h
	LD	C,A
STDIM6:	PUSH	HL
	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	POP	HL
	JR	NC,STDIM9
	LD	(HL),C
	INC	HL
	LD	B,4
STDIM7:	LD	(HL),0
	INC	HL
	DJNZ	STDIM7
	JR	STDIM6
STDIM9:	POP	HL
	CALL	SKCOM
	RET	NZ
	JP	STDIM

; ---- a variable to assign to: a name, or a name with "(" -> DE = its 5 bytes, NAME set ----
LVALUE:	CALL	GETNAME
	CALL	GETC
	CP	'('
	JP	NZ,FINDVAR
	JP	ARYELEM

; ======================================================================
;  the string space: SALLOC with garbage collection
; ======================================================================
; C bytes -> DE (Error 6 if there is no room even after collecting)
SALLOC:	PUSH	HL
	CALL	SALL1
	JR	NC,SALL9
	CALL	GARBAGE
	CALL	SALL1
	JP	C,ERRMEM
SALL9:	POP	HL
	RET
SALL1:	LD	HL,(STRTOP)
	LD	B,0
	OR	A
	SBC	HL,BC
	RET	C
	PUSH	HL
	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	POP	HL
	RET	C
	LD	(STRTOP),HL
	EX	DE,HL
	OR	A
	RET

; GARBAGE: move every string still used to the top of the string space (the highest first), drop the rest
GARBAGE:PUSH	BC
	PUSH	DE
	PUSH	HL
	LD	HL,(MTOPV)
	LD	(GCLIM),HL
	LD	(GCTOP),HL
GARB1:	LD	HL,0
	LD	(GCBEST),HL
	LD	IY,GCFIND
	CALL	ROOTS		; the highest string below GCLIM (in the string space)
	LD	HL,(GCBEST)
	LD	A,H
	OR	L
	JR	Z,GARB9
	; move GCLEN bytes from GCBEST up to GCTOP - GCLEN
	LD	A,(GCLEN)
	LD	C,A
	LD	B,0
	LD	HL,(GCTOP)
	OR	A
	SBC	HL,BC
	LD	(GCTOP),HL
	EX	DE,HL		; DE = new place
	LD	HL,(GCBEST)
	PUSH	HL
	PUSH	DE
	ADD	HL,BC
	DEC	HL		; source end
	EX	DE,HL
	ADD	HL,BC
	DEC	HL		; dest end
	EX	DE,HL
	LDDR
	POP	DE
	POP	HL
	LD	(GCBEST),HL	; (the old place)
	LD	(GCNEW),DE
	LD	IY,GCMOVE
	CALL	ROOTS		; every string at the old place now points at the new one
	LD	HL,(GCBEST)
	LD	(GCLIM),HL
	JR	GARB1
GARB9:	LD	HL,(GCTOP)
	LD	(STRTOP),HL
	POP	HL
	POP	DE
	POP	BC
	RET
GCNEW	EQU	BWORK+1E0H	; 2
; for each root (IY called with HL = the descriptor: length, address)
GCFIND:	LD	A,(HL)		; length 0: nothing
	OR	A
	RET	Z
	LD	C,A
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; DE = address
	PUSH	DE
	LD	HL,(STRTOP)	; in the string space?
	EX	DE,HL
	OR	A
	SBC	HL,DE
	POP	DE
	RET	C
	LD	HL,(GCLIM)	; below the limit?
	OR	A
	SBC	HL,DE
	RET	Z
	RET	C
	LD	HL,(GCBEST)	; above the best so far?
	OR	A
	SBC	HL,DE
	RET	NC
	LD	(GCBEST),DE
	LD	A,C
	LD	(GCLEN),A
	RET
GCMOVE:	LD	A,(HL)
	OR	A
	RET	Z
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	PUSH	HL
	LD	HL,(GCBEST)
	OR	A
	SBC	HL,DE
	POP	HL
	RET	NZ
	LD	DE,(GCNEW)
	LD	(HL),D
	DEC	HL
	LD	(HL),E
	RET
; call (IY) with HL = each string descriptor in use: string variables, string array elements, the value stack, STR, STR2
ROOTS:	LD	HL,(TXTEND)	; simple variables
ROOTS1:	LD	DE,(VAREND)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,ROOTS3
	INC	HL
	BIT	7,(HL)
	INC	HL
	JR	Z,ROOTS2
	PUSH	HL
	CALL	CALLIY
	POP	HL
ROOTS2:	LD	DE,5
	ADD	HL,DE
	JR	ROOTS1
ROOTS3:	; arrays (HL = VAREND)
ROOTS4:	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,ROOTS7
	PUSH	HL
	INC	HL
	LD	A,(HL)		; string?
	INC	HL
	LD	E,(HL)
	INC	HL
	LD	D,(HL)		; entry size
	INC	HL
	EX	(SP),HL		; (SP) = after the size, HL = the entry
	ADD	HL,DE		; the next entry
	EX	(SP),HL		; (SP) = next, HL = after the size
	BIT	7,A
	JR	Z,ROOTS6
	LD	A,(HL)		; dims: skip the sizes
	INC	HL
	ADD	A,A
	ADD	A,L
	LD	L,A
	JR	NC,ROOTS5
	INC	H
ROOTS5:	POP	DE		; the next entry
	PUSH	DE
	PUSH	HL
	OR	A
	SBC	HL,DE
	POP	HL
	JR	NC,ROOTS6
	PUSH	HL
	CALL	CALLIY
	POP	HL
	LD	DE,5
	ADD	HL,DE
	JR	ROOTS5
ROOTS6:	POP	HL
	JR	ROOTS4
ROOTS7:	LD	HL,VSTK		; the value stack
ROOTS8:	LD	DE,(VSP)
	OR	A
	SBC	HL,DE
	ADD	HL,DE
	JR	NC,ROOTS9
	LD	A,(HL)
	INC	HL
	OR	A
	JR	Z,ROOTSA
	PUSH	HL
	CALL	CALLIY
	POP	HL
ROOTSA:	LD	DE,8
	ADD	HL,DE
	JR	ROOTS8
ROOTS9:	LD	HL,STRL
	CALL	CALLIY
	LD	HL,STR2L
CALLIY:	JP	(IY)

; ======================================================================
;  string functions
; ======================================================================
; a string argument -> STR; then expect C
SARG:	CALL	EXPR
	CALL	STRCHK
	RET
; a new string of C bytes from (HL) -> STR (in the string space)
SNEW:	PUSH	HL
	CALL	SALLOC
	POP	HL
	PUSH	DE
	LD	A,C
	LD	(STRL),A
	OR	A
	JR	Z,SNEW1
	LD	B,0
	LDIR
SNEW1:	POP	DE
	LD	(STRP),DE
	LD	A,1
	LD	(VALTYP),A
	RET
; keep STR on the value stack while the next argument is read
NUMSARG:LD	C,','		; ", n" -> A (0-255)
	CALL	EXPECT
	CALL	PUSHV
	JP	NUMS2B
; LEFT$ / RIGHT$: (s, n) -> C = n cut to the string's length, A = the length
LRARGS:	CALL	SARG
	CALL	NUMSARG		; A = n
	PUSH	AF
	LD	C,')'
	CALL	EXPECT
	POP	AF
	LD	C,A
	LD	A,(STRL)
	CP	C
	RET	NC
	LD	C,A
	RET
FNLEFT:	CALL	LRARGS
	PUSH	HL
	LD	HL,(STRP)
	CALL	SNEW
	POP	HL
	RET
FNRIGHT:CALL	LRARGS
	PUSH	HL
	LD	HL,(STRP)
	LD	A,(STRL)
	SUB	C
	ADD	A,L
	LD	L,A
	JR	NC,FNRGT2
	INC	H
FNRGT2:	CALL	SNEW
	POP	HL
	RET
FNMID:	CALL	SARG		; MID$(s, p, n): p from 1
	CALL	NUMSARG		; A = p
	PUSH	AF
	CALL	PUSHV
	CALL	NUMSARG2	; A = n
	LD	B,A
	POP	AF
	LD	C,A		; C = p, B = n
	PUSH	BC
	LD	C,')'
	CALL	EXPECT
	POP	BC
	LD	A,C
	OR	A
	JP	Z,ERR3
	PUSH	HL
	LD	A,(STRL)
	CP	C
	JR	NC,FNMID1
	LD	C,0		; p past the end: empty
	LD	B,0
	JR	FNMID3
FNMID1:	SUB	C
	INC	A		; characters from p on
	CP	B
	JR	NC,FNMID2
	LD	B,A
FNMID2:	LD	HL,(STRP)
	LD	A,C
	DEC	A
	ADD	A,L
	LD	L,A
	JR	NC,FNMID3
	INC	H
FNMID3:	LD	C,B
	CALL	SNEW
	POP	HL
	RET
; ", n" when the string is already on the value stack -> A; STR back from it
NUMSARG2:
	LD	C,','
	CALL	EXPECT
NUMS2B:	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	LD	A,H
	OR	A
	JP	NZ,ERR3
	LD	A,L
	POP	HL
	PUSH	AF
	CALL	POPV
	LD	A,(STR2L)
	LD	(STRL),A
	PUSH	HL
	LD	HL,(STR2P)
	LD	(STRP),HL
	POP	HL
	LD	A,1
	LD	(VALTYP),A
	POP	AF
	RET
FNCHR:	CALL	GETC		; CHR$(n) / CHR$($xx): n 0-65535, its low byte (MZ-1Z001: CHR$(296) = CHR$(40))
	CALL	ADDRARG
	LD	A,E
	PUSH	AF
	LD	C,')'
	CALL	EXPECT
	POP	AF
	PUSH	HL
	LD	HL,FPK		; one byte
	LD	(HL),A
	LD	C,1
	CALL	SNEW
	POP	HL
	RET
FNASC:	CALL	SARG
	LD	C,')'
	CALL	EXPECT
	LD	A,(STRL)
	OR	A
	JP	Z,ERR3
	PUSH	HL
	LD	HL,(STRP)
	LD	A,(HL)
	CALL	ATOFAC
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
FNVAL:	CALL	SARG		; VAL(s): the number at its start (0 if none)
	LD	C,')'
	CALL	EXPECT
	PUSH	HL
	LD	A,(STRL)	; copy with a 0Dh at the end (FIN stops there)
	LD	C,A
	LD	HL,(STRP)
	LD	DE,CRBUF+128
	LD	B,0
	OR	A
	JR	Z,FNVAL1
	LDIR
FNVAL1:	LD	A,0DH
	LD	(DE),A
	LD	HL,CRBUF+128
	CALL	GETC
	LD	B,0		; sign
	CP	'+'
	JR	Z,FNVAL2
	CP	'-'
	JR	NZ,FNVAL3
	DEC	B
FNVAL2:	INC	HL
FNVAL3:	PUSH	BC
	LD	A,(HL)
	CP	'.'
	JR	Z,FNVAL4
	CALL	ISDIG
	JR	NC,FNVAL4
	CALL	FZERO
	JR	FNVAL5
FNVAL4:	CALL	FIN
	CALL	FROUND
	CALL	FRANGE
FNVAL5:	POP	BC
	INC	B
	CALL	Z,FNEG
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
FNSTR:	CALL	NARG		; STR$(x): as PRINT shows it, without the space in front
	PUSH	HL
	CALL	FOUT
	LD	HL,NUMBUF
	LD	A,(HL)
	CP	' '
	JR	NZ,FNSTR1
	INC	HL
FNSTR1:	LD	C,0
	PUSH	HL
FNSTR2:	LD	A,(HL)
	CP	0DH
	JR	Z,FNSTR3
	INC	HL
	INC	C
	JR	FNSTR2
FNSTR3:	POP	HL
	CALL	SNEW
	POP	HL
	RET
FNSPC:	CALL	NARG		; SPACE$(n)
	PUSH	HL
	CALL	FTOI
	JP	C,ERR3
	LD	A,H
	OR	A
	JP	NZ,ERR3
	LD	C,L
	LD	B,' '
	JR	FNREP
FNSTRG:	CALL	EXPR		; STRING$(s, n): the first character n times (n checked before s: MZ-1Z001's errors)
	LD	A,(VALTYP)
	LD	B,A
	LD	A,(STRL)
	LD	C,A
	LD	DE,(STRP)
	PUSH	DE
	PUSH	BC
	CALL	NUMSARG
	POP	BC
	POP	DE
	PUSH	AF
	LD	A,B
	OR	A
	JP	Z,ERR4
	LD	(STRP),DE
	LD	A,C
	LD	(STRL),A
	LD	C,')'
	CALL	EXPECT
	POP	AF
	PUSH	HL
	LD	C,A
	LD	A,(STRL)
	OR	A
	JP	Z,ERR3
	LD	HL,(STRP)
	LD	B,(HL)
FNREP:	PUSH	BC		; C bytes of character B
	CALL	SALLOC
	POP	BC
	LD	A,C
	LD	(STRL),A
	LD	(STRP),DE
	OR	A
	JR	Z,FNREP2
	LD	A,B
	LD	B,C
FNREP1:	LD	(DE),A
	INC	DE
	DJNZ	FNREP1
FNREP2:	LD	A,1
	LD	(VALTYP),A
	POP	HL
	RET
FNCHAR:	CALL	EXPR		; CHARACTER$(x, y): the character on the screen there
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	LD	A,L
	POP	HL
	PUSH	AF
	LD	C,','
	CALL	EXPECT
	CALL	EXPR
	CALL	NUMCHK
	PUSH	HL
	CALL	FTOI
	LD	B,L
	POP	HL
	POP	AF
	LD	C,A		; C = x, B = y
	PUSH	BC
	LD	C,')'
	CALL	EXPECT
	POP	BC
	PUSH	HL
	LD	A,(CSRX)
	PUSH	AF
	LD	A,(CSRY)
	PUSH	AF
	LD	A,C
	LD	(CSRX),A
	LD	A,B
	LD	(CSRY),A
	CALL	QPONT
	CALL	VOPEN
	LD	A,(HL)
	CALL	VCLOSE
	LD	(FPK),A
	POP	AF
	LD	(CSRY),A
	POP	AF
	LD	(CSRX),A
	LD	HL,FPK
	LD	C,1
	CALL	SNEW
	POP	HL
	RET
FNCSR:	LD	A,(HL)		; CSRH / CSRV: the cursor's column / row
	INC	HL
	CP	'H'
	LD	A,(CSRX)
	JR	Z,FNCSR1
	DEC	HL
	LD	A,(HL)
	INC	HL
	CP	'V'
	JP	NZ,ERR1
	LD	A,(CSRY)
FNCSR1:	PUSH	HL
	CALL	ATOFAC
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET
FNSIZE:	PUSH	HL		; SIZE: the free bytes, after dropping the strings no longer used (MZ-1Z001 drops them at once)
	XOR	A		; (the last string worked on is no longer in use here: the pending ones are on VSTK)
	LD	(STRL),A
	LD	(STR2L),A
	CALL	GARBAGE
	LD	HL,(STRTOP)
	LD	DE,(ARYEND)
	OR	A
	SBC	HL,DE
	CALL	ITOF
	POP	HL
	XOR	A
	LD	(VALTYP),A
	RET

; ======================================================================
;  INPUT ["prompt";] v [, v ...]  (no prompt: "? "; each variable asks again if the answer ran out)
; ======================================================================
STINPUT:	CALL	DFRUN		; typed: Error 19 (as MZ-1Z001)
	CALL	GETC
	CP	'/'		; INPUT/T: a data file
	JP	Z,ERR63		; INPUT/T: no data files (datanone.asm)
	CP	22H
	JR	NZ,STINP2
	CALL	EXPR		; the prompt
	LD	C,';'
	CALL	EXPECT
	LD	(INPTXT),HL
	CALL	PRSTR
	LD	HL,0
	LD	(INPP),HL
	LD	HL,(INPTXT)
	JR	STINP3
STINP2:	LD	DE,0
	LD	(INPP),DE
STINP3:	LD	(INPTXT),HL
	CALL	LVALUE		; DE = the variable
	LD	(INPTXT),HL
	PUSH	DE
	LD	HL,(INPP)	; an answer to take from?
	LD	A,H
	OR	L
	CALL	Z,INPASK
	LD	HL,(INPP)
	POP	DE
	LD	A,(NAME+1)
	BIT	7,A
	JR	NZ,STINPS
	; a number
	PUSH	DE
	CALL	GETC
	LD	B,0
	CP	'+'
	JR	Z,STINN1
	CP	'-'
	JR	NZ,STINN2
	DEC	B
STINN1:	INC	HL
STINN2:	LD	A,(HL)
	CP	'.'
	JR	Z,STINN3
	CALL	ISDIG
	JP	C,ERR4		; not a number: Error 4 (as MZ-1Z001)
STINN3:	PUSH	BC
	CALL	FIN
	CALL	FROUND
	CALL	FRANGE
	POP	BC
	INC	B
	CALL	Z,FNEG
	POP	DE
	PUSH	HL
	EX	DE,HL
	CALL	FST
	POP	HL
	JR	STINP8
STINPS:	; a string: "..." or up to ',' / the end (spaces in front skipped)
	CALL	GSTR
	CALL	SSTORE
STINP8:	CALL	GETC		; the answer: ',' -> more for the next variable; else asked again
	CP	','
	JR	NZ,STINP9
	INC	HL
	LD	(INPP),HL
	JR	STINPA
STINP9:	LD	HL,0
	LD	(INPP),HL
STINPA:	LD	HL,(INPTXT)
	CALL	SKCOM
	RET	NZ
	JP	STINP3
; ask: "? " unless a prompt was just shown; read a line; INPP = the answer (after the prompt's columns)
INPASK:	LD	A,(CSRX)
	OR	A
	JR	NZ,INPAS1	; (a prompt is on the line: no "? ")
	LD	A,'?'
	CALL	PRNT
	LD	A,' '
	CALL	PRNT
INPAS1:	LD	A,(CSRX)
	LD	(INPCOL),A
	LD	DE,LINEBUF
	LD	A,LINEMAX
	LD	(GETLN),A
	CALL	GETL
	LD	A,(LINEBUF)
	CP	0BH		; BREAK: stop the program
	JP	Z,INPBRK
	LD	HL,LINEBUF	; skip the prompt's columns (the line starts at column 0)
	LD	A,(INPCOL)
	LD	E,A
	LD	D,0
	ADD	HL,DE
	LD	(INPP),HL
	RET
INPBRK:	LD	HL,(INPTXT)
	LD	(CONTP),HL
	LD	HL,(CURPTR)
	LD	(CONTL),HL
	LD	DE,MBREAK
	JP	STOPMSG
; print STR
PRSTR:	PUSH	HL
	LD	HL,(STRP)
	LD	A,(STRL)
	OR	A
	JR	Z,PRSTR2
	LD	B,A
PRSTR1:	LD	A,(HL)
	CALL	PRNT
	INC	HL
	DJNZ	PRSTR1
PRSTR2:	POP	HL
	RET

; ======================================================================
;  POKE ad, n / USR(ad [, s$]) / INP@ p, v / OUT@ p, n
; ======================================================================
STPOKE:	CALL	ADDRARG
	PUSH	DE
	LD	C,','
	CALL	EXPECT
	CALL	BYTEARG
	POP	DE
	LD	(DE),A
	RET
STUSR:	CALL	ADDRARG		; (after "USR(")
	PUSH	DE
	CALL	GETC
	CP	','
	JR	NZ,STUSR1
	INC	HL
	CALL	SARG
	LD	C,')'
	CALL	EXPECT
	POP	IX
	PUSH	HL
	LD	HL,(STRP)	; DE = a copy with 0Dh after it (as MZ-1Z001 gives: machine code reads to the 0Dh), BC = the length
	LD	DE,LINEBUF
	LD	A,(STRL)
	LD	C,A
	LD	B,0
	OR	A
	JR	Z,STUSR4
	LDIR
STUSR4:	LD	A,0DH
	LD	(DE),A
	LD	DE,LINEBUF
	LD	A,(STRL)
	LD	C,A
	JR	STUSR2
STUSR1:	LD	C,')'
	CALL	EXPECT
	POP	IX
	PUSH	HL
STUSR2:	LD	HL,STUSR3
	PUSH	HL
	PUSH	IX		; HL = the address (as MZ-1Z001)
	POP	HL
	JP	(IX)		; CALL ad
STUSR3:	POP	HL
	RET
STINP:	CALL	BYTEARG		; INP@ p, v
	PUSH	AF
	LD	C,','
	CALL	EXPECT
	CALL	LVALUE
	POP	AF
	PUSH	HL
	PUSH	DE
	LD	C,A
	LD	B,0
	IN	A,(C)
	CALL	ATOFAC
	POP	HL
	CALL	FST
	POP	HL
	RET
STOUT:	CALL	BYTEARG		; OUT@ p, n
	PUSH	AF
	LD	C,','
	CALL	EXPECT
	CALL	BYTEARG
	POP	BC
	LD	C,B
	LD	B,0
	OUT	(C),A
	RET

