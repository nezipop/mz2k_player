; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; tape.asm -- 2K BASIC: the cassette: LOAD, SAVE, VERIFY, LIMIT.  The signal as MZ-1Z001 writes it:
;   1 bit = high then low; 0 = short (667 + 660 T), 1 = long (1332 + 1330 T).  1 byte = a long (start) + 8 bits from the top.
;   header: 10000 short, 40 long, 40 short, 1 long, 128 bytes, checksum (2 bytes, high first), 1 long, 256 short, the same again
;   body:   11000 short, 20 long, 20 short, 1 long, the bytes, checksum, 1 long, 256 short, the same again
;   checksum = the number of 1 bits.  Messages as MZ-1Z001: FOUND "name" / LOADING "name" / WRITING name
;   8255: E0h bit 3 STOP, bit 2 PLAY (low pulses); E2h bit 7 write data, bit 6 REC (low); E1h bit 6 read data, bit 7 BREAK

	IF	MZ80B
THDR	EQU	BWORK+330H	; 128: a header read / to write (2K BASIC 80B: its stack is at 1100h-11CFh)
	ELSE
THDR	EQU	1140H		; 128: a header read / to write (as the real ones: LOAD and 028Eh leave it there)
	ENDIF
TSUM	EQU	BWORK+3B0H	; 2: checksum
TNAME	EQU	BWORK+3B2H	; 17: the name asked for (0Dh at the end; first byte 0Dh = any)
TMODE	EQU	BWORK+3C3H	; 1: 0 LOAD, 1 VERIFY
TTXT	EQU	BWORK+3C4H	; 2: the text pointer during tape work
MTOPV	EQU	BWORK+3C6H	; 2: the top of the BASIC's memory (LIMIT), at most MEMTOP

	IF	SD
	ELSE
; ---- the deck ----
TPLAY:	LD	A,(PASH)	; PLAY: a low pulse on bit 2 (MZ-80B: a high one)
	IF	MZ80B
	OR	04H
	ELSE
	AND	0FBH
	ENDIF
	OUT	(PPIA),A
	LD	A,(PASH)
	OUT	(PPIA),A
	RET
TREC:	LD	A,0CH		; REC (PC6 low), then PLAY
	OUT	(PPICW),A
	JR	TPLAY

	ENDIF

; BREAK while the tape runs: stop the deck, "*Break" (in a program: " in line")
TBRK:	LD	HL,(RDSP)	; in 028Eh: back to its caller
	LD	A,H
	OR	L
	JR	Z,TBRK0
	LD	SP,HL
	JP	RDFAIL
TBRK0:	LD	SP,STACKT
	CALL	TSTOP
	CALL	BRKUP
	LD	A,(MONF)	; in MON: back to "*" (as MZ-1Z001's monitor)
	OR	A
	JP	NZ,MONP
	LD	A,(RUNFLG)
	OR	A
	JR	Z,TBRK1
	LD	HL,(TTXT)
	LD	(CONTP),HL
	LD	HL,(CURPTR)
	LD	(CONTL),HL
	LD	DE,MBREAK
	JP	BRKMSG
TBRK1:	CALL	MONNL
	LD	DE,MBRK0
	CALL	MSG
	CALL	LETNL
	CALL	BELL
	JP	READY
MBRK0:	DB	"*Break",0DH

TMRKN	EQU	BWORK+3C8H	; 1
TMSAVE	EQU	BWORK+3C9H	; 1
TWB	EQU	BWORK+3CAH	; 1
	IF	SD
	INCLUDE	"sd.asm"	; the SD card in place of the deck: TRBLK, TWHDR, TWBODY, TPLAY
	ELSE
; ======================================================================
;  writing: CY = the bit.  Timed for 1332 / 1330 T (long) and 667 / 660 T (short) with the call around it
; ======================================================================
TWBIT:	LD	A,0FH		; data high
	OUT	(PPICW),A
	LD	B,50
	JR	NC,TWB1
	LD	B,101
TWB1:	DJNZ	TWB1
	LD	A,0EH		; data low
	OUT	(PPICW),A
	LD	B,45
	JR	NC,TWB2
	LD	B,96
TWB2:	DJNZ	TWB2
	RET
; DE times bit CY
TWMANY:	LD	A,0
	RLA
	LD	(TWB),A
TWMAN1:	LD	A,(TWB)
	RRA
	PUSH	DE
	CALL	TWBIT
	POP	DE
	DEC	DE
	LD	A,D
	OR	E
	JR	NZ,TWMAN1
	RET
; a byte A (start bit, 8 bits from the top), counting the 1s in TSUM
TWBYTE:	LD	C,A
	SCF
	CALL	TWBIT
	LD	A,C
	LD	B,8
TWBY1:	PUSH	BC
	RLA
	LD	C,A
	JR	NC,TWBY2
	LD	HL,(TSUM)
	INC	HL
	LD	(TSUM),HL
	SCF
TWBY2:	CALL	TWBIT
	LD	A,C
	POP	BC
	DJNZ	TWBY1
	RET
; a block: HL = data, DE = length, A = the mark's long count (40 / 20), BC = the leading shorts
TWBLK:	PUSH	HL
	PUSH	DE
	PUSH	AF
	LD	D,B
	LD	E,C
	OR	A		; the leading shorts
	CALL	TWMANY
	POP	AF
	PUSH	AF
	LD	E,A
	LD	D,0
	SCF			; the mark: longs, shorts, a long
	CALL	TWMANY
	POP	AF
	LD	E,A
	LD	D,0
	OR	A
	CALL	TWMANY
	SCF
	CALL	TWBIT
	POP	DE
	POP	HL
	LD	B,2		; two copies
TWBLK1:	LD	A,B		; before the copy: 256 shorts (none after it, as MZ-1Z001)
	DEC	A
	JR	NZ,TWBLK3
	PUSH	BC
	PUSH	HL
	PUSH	DE
	LD	DE,256
	OR	A
	CALL	TWMANY
	POP	DE
	POP	HL
	POP	BC
TWBLK3:	PUSH	BC
	PUSH	HL
	PUSH	DE
	LD	HL,0
	LD	(TSUM),HL
	POP	DE
	POP	HL
	PUSH	HL
	PUSH	DE
TWBLK2:	LD	A,(HL)
	PUSH	HL
	PUSH	DE
	CALL	TWBYTE
	POP	DE
	POP	HL
	INC	HL
	DEC	DE
	LD	A,D
	OR	E
	JR	NZ,TWBLK2
	LD	A,(TSUM+1)	; the checksum, high first (not counted)
	LD	HL,(TSUM)
	PUSH	HL
	CALL	TWBYTE
	POP	HL
	LD	A,L
	CALL	TWBYTE
	SCF
	CALL	TWBIT
	POP	DE
	POP	HL
	POP	BC
	DJNZ	TWBLK1
	RET

; ======================================================================
;  reading
; ======================================================================
; one bit -> CY (waits for a rising edge, then looks about 1000 T later)
TRBIT:	IN	A,(PPIB)	; wait while high (the last bit's high half)
	RLA
	JP	NC,TBRK		; (bit 7: BREAK)
	RLA
	JR	C,TRBIT
TRB1:	IN	A,(PPIB)	; low: wait for the rise
	RLA
	JP	NC,TBRK
	RLA
	JR	NC,TRB1
	LD	A,60		; ~1000 T after the rise (short high 660, long high 1330)
TRB2:	DEC	A
	JR	NZ,TRB2
	IN	A,(PPIB)
	RLA
	RLA			; CY = still high = long = 1
	RET
; a byte -> A (C flag set: no start bit), counting the 1s in TSUM
TRBYTE:	CALL	TRBIT
	CCF
	RET	C		; (a 0 where the start bit should be)
TRBY8:	LD	B,8
	LD	C,0
TRBY1:	PUSH	BC
	CALL	TRBIT
	POP	BC
	JR	NC,TRBY2
	LD	HL,(TSUM)	; (no flags change: CY stays 1)
	INC	HL
	LD	(TSUM),HL
TRBY2:	RL	C
	DJNZ	TRBY1
	LD	A,C
	OR	A
	RET
; find a mark: at least A longs, then at least 18 shorts, then the long before the data
TRMARK:	LD	(TMRKN),A
TRMK0:	LD	D,0		; longs seen
TRMK1:	CALL	TRBIT
	JR	NC,TRMK2
	INC	D
	JR	NZ,TRMK1
	DEC	D
	JR	TRMK1
TRMK2:	LD	A,(TMRKN)
	CP	D
	JR	Z,TRMK3
	JR	NC,TRMK0	; too few longs
TRMK3:	LD	E,1		; shorts seen
TRMK4:	CALL	TRBIT
	JR	C,TRMK5
	INC	E
	JR	NZ,TRMK4
	DEC	E
	JR	TRMK4
TRMK5:	LD	A,E
	CP	18
	RET	NC		; the long after enough shorts: the data next
	LD	D,1
	JR	TRMK1
; a block's first copy: A = the mark's longs (at least), HL = where (0: compare for VERIFY ... see TMODE), DE = length
;   -> CY = 1 checksum wrong
TRBLK:	CALL	TRMKS		; the mark
	PUSH	HL
	PUSH	DE
	CALL	TRCOPY		; the first copy
	POP	DE
	POP	HL
	RET	NC
	XOR	A		; wrong: the second copy, after its 256 shorts (as the real ones; 2026-12-03); the long
	CALL	TRMKS		;   after them is its first byte's start bit
	CALL	TRSUM0
	PUSH	HL
	PUSH	DE
	CALL	TRBY8
	JR	TRBLKB
TRCOPY:	CALL	TRSUM0
TRBLK1:	LD	A,D
	OR	E
	JR	Z,TRBLK3
	PUSH	HL
	PUSH	DE
	CALL	TRBYTE
TRBLKB:	POP	DE
	POP	HL
	RET	C
	LD	C,A
	LD	A,(TMODE)
	OR	A
	JR	NZ,TRBLK2
	LD	(HL),C
	JR	TRBLK4
TRBLK2:	LD	A,(HL)		; VERIFY: compare
	CP	C
	JR	NZ,TRBLKE
TRBLK4:	INC	HL
	DEC	DE
	JR	TRBLK1
TRBLK3:	LD	HL,(TSUM)	; the checksum
	PUSH	HL
	CALL	TRBYTE
	POP	HL
	RET	C
	CP	H
	JR	NZ,TRBLKE
	PUSH	HL
	CALL	TRBYTE
	POP	HL
	RET	C
	CP	L
	RET	Z
TRBLKE:	SCF
	RET
TRSUM0:	PUSH	HL
	LD	HL,0
	LD	(TSUM),HL
	POP	HL
	RET
TRMKS:	PUSH	HL
	PUSH	DE
	CALL	TRMARK
	POP	DE
	POP	HL
	RET

	ENDIF

; 028Eh (as MZ-1Z001 / 1Z002 / SB-5520's monitor, seen from outside; 2026-12-03): the deck stopped and played, the next
;   header read to THDR (1140h; 2K BASIC 80B: its own place) -> A = 0, Z, NC, HL = THDR, BC = 128, the deck still playing.
;   Both copies wrong: CHECK SUM ERROR (no new line); BREAK: nothing shown; either: the deck stopped, A = FFh, Z, CY
RDHDR:	LD	(RDSP),SP	; (TBRK comes back here)
	CALL	TSTOP
	CALL	TPLAY
	LD	A,36
	LD	HL,THDR
	LD	DE,128
	CALL	TRBLK
	JR	NC,RDH1
	LD	DE,MCSUM
	CALL	MSG
RDFAIL:	CALL	TSTOP
	CALL	RDEND
	XOR	A
	SCF
	LD	A,0FFH
	RET
RDH1:	CALL	RDEND
	XOR	A
	RET
; 02B2h (as MZ-1Z001's monitor, seen from outside; 2026-12-03): the body of the block whose header 028Eh read (THDR: its length and
;   load address; the deck keeps playing from 028Eh) -> read there, the deck stopped.  Both copies wrong: as 028Eh
RDBODY:	LD	(RDSP),SP
	LD	HL,(THDR+14H)
	LD	DE,(THDR+12H)
	LD	A,18
	CALL	TRBLK
	JR	NC,RDB1
	LD	DE,MCSUM
	CALL	MSG
	JR	RDFAIL
RDB1:	CALL	TSTOP
	JR	RDH1
RDSP	EQU	BWORK+3CBH	; 2: the stack in 028Eh (0: not in it)

; ======================================================================
;  LOAD ["name"]  (VERIFY is left out of 2K BASIC: TMODE 1 is MON's V only)
; ======================================================================
STLOAD:	XOR	A
	LD	(TMODE),A
	CALL	TNAMEARG
	LD	(TTXT),HL
	CALL	TPLAY
TLD1:	; the next header
	LD	A,36
	LD	HL,THDR
	LD	DE,128
	CALL	TRBLK
	JP	C,TLDERR	; both copies wrong: CHECK SUM ERROR (as the real ones)
	LD	DE,MFOUND
	CALL	TMSGN		; FOUND "name"
	CALL	TNAMEEQ
	JR	NZ,TLD1		; not the one asked for
	LD	A,(THDR)
	CP	1
	JR	NZ,TLD1A
	LD	HL,(THDR+14H)	; machine code below LIMIT: Error 18
	LD	DE,(CSEND)
	OR	A
	SBC	HL,DE
	JR	NC,TLD1A
	CALL	TSTOP
	LD	A,18
	JP	BERROR
TLD1A:
	LD	DE,MLOADG
	CALL	TMSGQ		; LOADING "name" (no new line: the rest of the line goes on after it, as the real ones)
	LD	A,(THDR)
	CP	2
	JR	Z,TLDBAS
	CP	1
	JP	NZ,TLDERR
	; machine code: to its load address
	LD	HL,(THDR+14H)
	LD	DE,(THDR+12H)
	LD	A,18
	CALL	TRBLK
	PUSH	AF
	CALL	TSTOP
	POP	AF
	JP	C,TLDERR
	LD	HL,(TTXT)
	LD	A,(RUNFLG)
	OR	A
	RET	NZ		; in a program: on with it
	JP	READY
TLDBAS:	; a BASIC program: to TXTTAB, lengths made into links
	LD	HL,TXTTAB
	LD	DE,(THDR+12H)
	ADD	HL,DE
	JP	C,ERRMEM
	PUSH	HL
	LD	DE,(MTOPV)
	OR	A
	SBC	HL,DE
	POP	HL
	JP	NC,ERRMEM
	LD	HL,TXTTAB
	LD	DE,(THDR+12H)
	LD	A,18
	CALL	TRBLK
	PUSH	AF
	CALL	TSTOP
	POP	AF
	JR	C,TLDERRN
	CALL	TLINKS
	CALL	CLRVAR
	CALL	CLRRUN
	LD	HL,0
	LD	(CONTP),HL
	LD	HL,(TTXT)	; the rest of the line goes on (LOAD:RUN), as the real ones
	RET
TLDERRN:CALL	NEWPRG		; a broken program is not kept
	CALL	CLRVAR
TLDERR:	CALL	TSTOP		; CHECK SUM ERROR, then as a break
	CALL	MONNL
	LD	DE,MCSUM
	CALL	MSG
	CALL	LETNL
	JP	TBRK
MOK:	DB	"OK",0DH
MCSUM:	DB	"CHECK SUM ERROR",0DH
MFOUND:	DB	"FOUND ",0DH
MLOADG:	DB	"LOADING ",0DH
MVERIF:	DB	"VERIFYING ",0DH
MWRITE:	DB	"WRITING ",0DH
; message DE, then the header's name in quotes, a new line
TMSGN:	CALL	TMSGQ
	JP	LETNL
TMSGQ:	CALL	MONNL
	CALL	MSG
	LD	A,22H
	CALL	PRNT
	LD	DE,THDR+1
	CALL	TMSGNM
	LD	A,22H
	JP	PRNT
TMSGNM:	LD	B,16		; the name (to 0Dh, at most 16)
TMSGN1:	LD	A,(DE)
	CP	0DH
	RET	Z
	CALL	PRNT
	INC	DE
	DJNZ	TMSGN1
	RET
; the name asked for ("..." after the statement, or none) -> TNAME
TNAMEARG:
	LD	A,0DH
	LD	(TNAME),A
	CALL	GETC
	CP	22H
	RET	NZ
	CALL	EXPR
	CALL	STRCHK
	PUSH	HL
	LD	HL,(STRP)
	LD	DE,TNAME
	LD	A,(STRL)
	CP	17
	JR	C,TNAM1
	LD	A,16
TNAM1:	OR	A
	JR	Z,TNAM2
	LD	C,A
	LD	B,0
	LDIR
TNAM2:	LD	A,0DH
	LD	(DE),A
	POP	HL
	RET
; Z = 1 when the header's name is the one asked for (or none was asked for)
TNAMEEQ:LD	A,(TNAME)
	CP	0DH
	RET	Z
	LD	HL,TNAME
	LD	DE,THDR+1
	LD	B,17
TNMEQ1:	LD	A,(DE)
	CP	(HL)
	RET	NZ
	CP	0DH
	RET	Z
	INC	HL
	INC	DE
	DJNZ	TNMEQ1
	RET
; the program's links -> lengths (as on the tape), and back
TLENS:	LD	HL,TXTTAB
TLENS1:	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	DEC	HL
	LD	A,D
	OR	E
	RET	Z
	PUSH	DE
	EX	DE,HL
	OR	A
	SBC	HL,DE		; length = next - this
	EX	DE,HL
	LD	(HL),E
	INC	HL
	LD	(HL),D
	POP	HL
	JR	TLENS1
TLINKS:	LD	HL,TXTTAB
TLINK1:	LD	E,(HL)
	INC	HL
	LD	D,(HL)
	DEC	HL
	LD	A,D
	OR	E
	JR	Z,TLINK2
	PUSH	HL
	ADD	HL,DE		; next = this + length
	EX	DE,HL
	POP	HL
	LD	(HL),E
	INC	HL
	LD	(HL),D
	EX	DE,HL
	JR	TLINK1
TLINK2:	INC	HL
	INC	HL
	LD	(TXTEND),HL
	RET

; ======================================================================
;  SAVE ["name"]: the BASIC program
; ======================================================================
STSAVE:	CALL	TNAMEARG
	LD	(TTXT),HL
	LD	A,2
	CALL	THDRMK
	JR	TSV4
; the header in THDR: type A, the name asked for (0Dh to 17 bytes), zeros
THDRMK:	LD	HL,THDR
	LD	B,128
TSV1:	LD	(HL),0
	INC	HL
	DJNZ	TSV1
	LD	(THDR),A
	LD	HL,THDR+1
	LD	B,17
TSV2:	LD	(HL),0DH
	INC	HL
	DJNZ	TSV2
	LD	HL,TNAME
	LD	DE,THDR+1
TSV3:	LD	A,(HL)
	CP	0DH
	JR	Z,TSV5
	LD	(DE),A
	INC	HL
	INC	DE
	JR	TSV3
TSV5:	RET
TSV4:	LD	HL,(TXTEND)
	LD	DE,TXTTAB
	OR	A
	SBC	HL,DE
	LD	(THDR+12H),HL
	LD	HL,TXTTAB
	LD	(THDR+14H),HL
	CALL	TWHDR
	CALL	TLENS
	LD	HL,TXTTAB
	LD	DE,(THDR+12H)
	CALL	TWBODY
	CALL	TLINKS
	CALL	TSTOP
	LD	HL,(TTXT)
	LD	A,(RUNFLG)
	OR	A
	RET	NZ
	JP	READY

	IF	SD
	ELSE
; the deck to REC, "WRITING name" (no quotes), the header in THDR written (SAVE, MON's S)
TWHDR:	CALL	TWPRE		; (STOP, a wait, REC, WRITING, 8.3 s: twpre.asm)
	LD	HL,THDR
	LD	DE,128
	LD	A,40
	LD	BC,10000
	JP	TWBLK
; the body: HL = data, DE = length
TWBODY:	LD	A,20
	LD	BC,11000
	CALL	TWBLK
	LD	HL,TDLB	; 8.3 s more before the STOP (as MZ-1Z001; twpre.asm)
	JP	TDLY
	ENDIF
; message DE, then the header's name without quotes, a new line (MON's messages)
TMSGU:	CALL	MONNL
	CALL	MSG
	LD	DE,THDR+1
	CALL	TMSGNM
	JP	LETNL

; ---- LIMIT ad / LIMIT MAX: the BASIC's memory ends at ad (machine code above it is kept) ----
STLIMIT:CALL	GETC
	CP	'M'
	JR	NZ,STLIM1
	INC	HL
	LD	C,'A'
	CALL	EXPECT
	LD	C,'X'
	CALL	EXPECT
	LD	DE,LIMMAX
	JR	STLIM2
STLIM1:	CALL	ADDRARG
	PUSH	HL		; at most FF00h (else Error 3)
	LD	HL,LIMMAX
	OR	A
	SBC	HL,DE
	POP	HL
	JP	C,ERR3
STLIM2:	PUSH	HL
	CALL	SETLIM
	CALL	CLRVAR
	CALL	CLRRUN
	POP	HL
	RET
; the BASIC's memory up to DE (LIMIT): strings below DE - 184, FOR / GOSUB frames in the 184 bytes
SETLIM:	LD	(CSEND),DE
	EX	DE,HL
	LD	DE,-184
	ADD	HL,DE
	LD	(MTOPV),HL
	LD	(CSBASE),HL
	RET
