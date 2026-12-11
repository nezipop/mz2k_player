; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; 2kbasic.asm -- 2K BASIC: a BASIC for the MZ-2000 / MZ-2200 that runs MZ-1Z001's programs (2026-12-01-)
;   Written from the manuals and from what MZ-1Z001 is seen to do from the outside (basic2k/NOTES.md); none of
;   Sharp's code is used.  Loaded by the IPL like MZ-1Z001: the tape's file is put at 0000h and started there.
;
;   Memory (as MZ-1Z001, so that machine code made for it finds things where it expects them):
;     0000h-0FFFh  the monitor's entries at the manual's addresses (table 1-1), our own code between them
;     1000h-12FFh  the monitor's work area (BUFER 1093h, cursor X / Y 11D1h / 11D2h, ...)
;     1300h-       the BASIC
;     545Ch-       the BASIC program
;
;   Build: z80as (the library's fixed one) -- see basic2k/tools/build.sh

	INCLUDE	"build.inc"	; COLOR (0: MZ-1Z001, 1: MZ-1Z002) and SHIFT (0 / 1100h: MZ-1Z002 has all from 4D00h 1100h higher),
				;   MZ80B (1: SB-5520's statements on the MZ-80B)
	IF	MZ80B
BWORK	EQU	4D08H		; the BASIC's work area (+100h-: 4E08h-515Bh; below it the line typed: SB-5520's programs start at 515Ch)
	ELSE
BWORK	EQU	5000H+SHIFT		; the BASIC's work area (5000h-545Bh)
	ENDIF

; ---- ports ----
PPIA	EQU	0E0H		; 8255 port A
PPIB	EQU	0E1H		; 8255 port B (BREAK = bit 7, 0 when down)
PPIC	EQU	0E2H
PPICW	EQU	0E3H		; 8255 control (bit set / reset)
PIOA	EQU	0E8H		; PIO A: bit 7 V-RAM window, 6 text (1) / graphics (0), 5 80 columns, 4 key strobe, 3-0 key row
PIOB	EQU	0EAH		; PIO B: the key row's data (0 = down)

; ---- the monitor's work area (addresses as MZ-1Z001M) ----
BUFER	EQU	1093H		; the monitor's line buffer (GETL with 27h characters)
CSRX	EQU	11D1H		; cursor column
CSRY	EQU	11D2H		; cursor row
GETLN	EQU	06A2H		; GETL - 2: the most characters GETL takes (with the 0Dh)

; ---- our own work area (in the monitor's area, places MZ-1Z001 is not seen to use: to be checked) ----
WORK	EQU	1200H
E8SH	EQU	WORK+0		; what E8h's top bits are (window / text / 80 columns)
LASTK	EQU	WORK+1		; the key last seen (for repeats)
RPT	EQU	WORK+2		; 2 bytes: repeat counter
CSRCH	EQU	WORK+4		; the character under the cursor while it is shown
KMODE	EQU	WORK+5		; key modes: bit 0 graphics, 1 shift lock, 2 kana (one of them; CR ends it), 3 CHANGE (stays), 4 control pictures (CR ends it)
TMPC	EQU	WORK+6
WIDTH	EQU	WORK+7		; 40 / 80 characters a row
SCTOP	EQU	WORK+8		; the scrolling area: first row
SCBOT	EQU	WORK+9		;   last row
PASH	EQU	WORK+10		; what 8255 port A rests at (bit 4: 0 = reversed screen)
KEYP	EQU	WORK+11		; 2: the function key's text being typed (0: none)
CSRON	EQU	WORK+13		; 1: the cursor is shown now (it blinks while a key is awaited)
DKTAB	EQU	1240H		; 160: the function keys' texts (F1-F10, each to 0Dh; 7Fh = CR), as DEF KEY sets them
CONT	EQU	WORK+16		; 25 bytes: 1 = the row goes on from the row above (a long line)

TEXTV	EQU	0D000H		; text V-RAM (40 columns: 40 x 25)
ROWS	EQU	25

	ORG	0000H
	JP	COLD
	INCLUDE	"kmtab_gn.inc"	; (0003h-0037h: a table, nothing runs into 0038h)
	DS	0038H-$
	JP	MRST		; 0038h: RST 38h shows the registers and goes into MON (as MZ-1Z001; mon3.asm)
	INCLUDE	"screen.asm"	; (in the free room between the monitor's entries)
	DS	028EH-$
	JP	RDHDR		; 028Eh: the next tape header to 1140h (as MZ-1Z001's monitor, seen from outside; tape.asm)
	IF	SD
TSTOP:	RET			; (the SD card: no deck)
	ELSE
TSTOP:	LD	A,(PASH)	; STOP: a low pulse on bit 3 (MZ-80B: a high one)
	IF	MZ80B
	OR	08H
	ELSE
	AND	0F7H
	ENDIF
	OUT	(PPIA),A
	LD	A,(PASH)
	OUT	(PPIA),A
	LD	A,0DH		; REC off (PC6 high)
	OUT	(PPICW),A
	INC	A		; 0Eh: write data low (one byte less than LD A,0EH: the room up to 02B2h)
	OUT	(PPICW),A
	RET
	ENDIF
RDEND:	LD	HL,0
	LD	(RDSP),HL
	LD	HL,THDR
	LD	BC,128
	RET
	DS	02B2H-$
	JP	RDBODY		; 02B2h: the body of that block, to its load address (tape.asm)
	INCLUDE	"screen2.asm"
	INCLUDE	"auto.asm"

; ======================================================================
;  the monitor's entries (manual table 1-1).  Each is a JP to our routine.
; ======================================================================
	DS	0562H-$
	JP	BRKEY		; 0562h BRKEY: Z = 1 when BREAK is down
	INCLUDE	"printer.asm"
	DS	05F3H-$
	JP	ASC		; 05F3h ASC
	DS	05FDH-$
	JP	HEX		; 05FDh HEX
	IF	SD
	ELSE
	INCLUDE	"tdly.asm"
	ENDIF
	DS	0614H-$
	JP	HLHEX		; 0614h HLHEX
	IF	SD
	ELSE
	INCLUDE	"twpr0.asm"
	ENDIF
	DS	0623H-$
	JP	TWOHEX		; 0623h 2HEX
	INCLUDE	"printer2.asm"
	INCLUDE	"kmcr.asm"
	INCLUDE	"lstraw.asm"
MSGNL:	CALL	MSG		; (the boot screen: a line and a new line; here for room)
	JP	LETNL
MCOPY:	DB	"(C) 2026 nezipop",0DH	; the boot screen's copyright line (in the free room before GETLN)
	DS	GETLN-$
	DB	27H		; 06A2h: GETL's limit (data)
	DB	0
	IF	MZ80B
	JP	GETL		; 06A4h GETL
	ELSE
	JP	SGETL		; 06A4h GETL (safe.asm)
	ENDIF
	INCLUDE	"datanone.asm"
	INCLUDE	"cursor.asm"
	INCLUDE	"kmap.asm"
	INCLUDE	"kmtab_ks.inc"
	INCLUDE	"mon1.asm"
	INCLUDE	"gaddrp.asm"
	DS	0832H-$
	JP	GETKY		; 0832h GETKY
	INCLUDE	"printer3.asm"
	DS	0889H-$
	IF	MZ80B
	JP	MSG		; 0889h MSG
	ELSE
	JP	SMSG		; 0889h MSG (safe.asm)
	ENDIF
	INCLUDE	"printer4.asm"
	DS	08B5H-$
	IF	MZ80B
	DS	3
	ELSE
	JP	SRAW		; 08B5h: a character as it is (any code) at the cursor, on to the next place; A = 1 on return
	ENDIF
MMADR:	DB	"M-ADR.$",0DH	; (MON: mon1.asm)
	DS	08C4H-$
	LD	A,20H		; 08C4h PRNTS: a space, on into PRNT (only 2 bytes between the two entries)
	IF	MZ80B
	JP	PRNT		; 08C6h PRNT
	ELSE
	JP	SPRNT		; 08C6h PRNT (safe.asm)
	ENDIF
	INCLUDE	"misc.asm"
	INCLUDE	"kmtab_gs.inc"
MJADR:	DB	"J-ADR.$",0DH	; (MON: mon1.asm)
	INCLUDE	"kpic.asm"
	DS	0952H-$
GETMOD:	DB	0A6H		; 0952h: GET's key mode: 0 = the key held is read each time, else only a key newly
				;   pressed (programs POKE 0 / 166 here: PITMAN2000)
	INCLUDE	"printer5.asm"
	INCLUDE	"mon3.asm"
	INCLUDE	"safe.asm"	; (in the free room before 0A2Eh)
	DS	0A2EH-$
	IF	MZ80B
	JP	LETNL		; 0A2Eh LETNL
	ELSE
	IF	MZ80B
	JP	LETNL		; 0A2Eh LETNL
	ELSE
	JP	SLETNL		; 0A2Eh LETNL (safe.asm)
	ENDIF
	ENDIF
	INCLUDE	"sound.asm"
	INCLUDE	"kmset.asm"
	DS	0C29H-$
	JP	QPONT		; 0C29h ?PONT
	INCLUDE	"keyfn.asm"
	INCLUDE	"kmtab_kn.inc"
	DS	0E50H-$
	JP	XTEMP		; 0E50h XTEMP
	DS	0E5EH-$
	JP	TIMST		; 0E5Eh TIMST
	INCLUDE	"printer7.asm"
	INCLUDE	"fptab2.asm"	; (FIN's powers of ten: fp.asm)
	DS	0EA9H-$
	JP	TIMRD		; 0EA9h TIMRD
	INCLUDE	"printer6.asm"
	INCLUDE	"imgnum.asm"
	INCLUDE	"fptab.asm"
	DS	0F14H-$
	JP	BELL		; 0F14h BELL
	DS	0F22H-$
	JP	SOUT		; 0F22h SOUT
	IF	SD
	ELSE
	INCLUDE	"twpre.asm"
	ENDIF
	DS	0F3FH-$
	JP	MELDY		; 0F3Fh MELDY
	INCLUDE	"tabn.asm"
	INCLUDE	"mon2.asm"
	DS	1000H-$		; (1000h-: the monitor's work area)
	DS	1300H-$

; ======================================================================
;  1300h: the hot start (as MZ-1Z001's: MON's J 1300 goes back to Ready, the program and variables kept);
;  the cold start after it (0000h jumps there)
; ======================================================================
	JP	READY
COLD:	LD	SP,0000H
	LD	HL,LINEBUF-1	; the memory from the line buffer up to the stack cleared (MZ-1Z001 leaves it 0 too; the code's last
	LD	DE,LINEBUF	;   bytes before the buffer are KEYTABS' last row: kept)
	LD	BC,0FF00H-LINEBUF
	LD	(HL),0
	LDIR
	LD	SP,STACKT
	XOR	A
	LD	(KMODE),A
	LD	(LASTK),A
	IF	MZ80B
	XOR	A		; window closed (bit 6 = 0: it opens at D000h / E000h)
	ELSE
	LD	A,40H		; text selected, window closed
	ENDIF
	LD	(E8SH),A
	OUT	(PIOA),A
	IF	MZ80B
	LD	A,12H		; (SB-5520's port A)
	ELSE
	LD	A,0FFH
	ENDIF
	LD	(PASH),A
	OUT	(PPIA),A
	LD	A,40
	LD	(WIDTH),A
	XOR	A
	LD	(SCTOP),A
	LD	A,ROWS-1
	LD	(SCBOT),A
	XOR	A
	OUT	(0F4H),A	; background black (MZ-80B: input page 1, no graphics shown)
	IF	MZ80B
	INC	A
	ELSE
	OUT	(0F6H),A	; no graphics shown
	LD	A,7
	OUT	(0F5H),A	; text white, text in front
	LD	A,1
	OUT	(0F7H),A
	ENDIF
	LD	(GIN),A
	LD	(GRES),A	; 320 x 200 (GN)
	IF	COLOR
	LD	(GCOL),A	; blue
	LD	A,7
	LD	(CF5),A
	ENDIF
	LD	A,4
	LD	(MTEMPO),A	; tempo 4, length 5
	INC	A
	LD	(MLEN),A
	XOR	A
	LD	(GSHOW),A
	LD	HL,0
	LD	(POSH),HL
	LD	(POSV),HL
	CALL	PITINI		; the clock from 00:00:00
	LD	HL,DKDEF	; the function keys as MZ-1Z001 starts with them
	LD	DE,DKTAB
	LD	BC,DKDEFE-DKDEF
	LDIR
	LD	HL,0
	LD	(KEYP),HL
	LD	A,27H
	LD	(GETLN),A
	CALL	CLS
	JP	BSTART

DKDEF:	DB	"RUN  ",7FH,0DH,"LIST",7FH,0DH,"CONSOLE",0DH,"CONT",7FH,0DH,"AUTO",7FH,0DH
	DB	"CHR$(",0DH,"DEF KEY(",0DH,"GRAPH",0DH,"SAVE",22H,0DH,"LOAD ",7FH,0DH
DKDEFE:
BANNER:
	IF	COLOR
	DB	"** 2K COLOR BASIC  Ver 1.2 **",0DH
	ELSE
	IF	MZ80B
	DB	"** 2K BASIC 80B  Ver 1.2 **",0DH
	ELSE
	DB	"** 2K BASIC  Ver 1.2 **",0DH
	ENDIF
	ENDIF
MREADY:	DB	"Ready",0DH

LINEMAX	EQU	250
	IF	MZ80B
STACKT	EQU	11D0H			; the Z80 stack: 1100h-11CFh, in the monitor's work area (no room by the program; 1000h-10FFh: CRBUF)
	ELSE
STACKT	EQU	5000H+SHIFT		; the Z80 stack: 4F00h-4FFFh (below every window: machine code may open G-RAM at C000h)
	ENDIF
LINEBUF	EQU	4D0DH+SHIFT		; the line typed (as MZ-1Z001's place)

; ======================================================================
;  the screen
; ======================================================================
; open the text V-RAM window (D000h-), keep the key row bits as they are
VOPEN:	PUSH	AF
	LD	A,(E8SH)
	IF	MZ80B
	OR	80H		; (MZ-80B: bit 6 = 0 opens text at D000h, graphics at E000h)
	ELSE
	OR	0C0H
	ENDIF
	OUT	(PIOA),A
	POP	AF
	RET
VCLOSE:	PUSH	AF
	LD	A,(E8SH)
	OUT	(PIOA),A
	POP	AF
	RET

; HL = the V-RAM address of row A's start.  Keeps all but AF, HL
ROWADR:	PUSH	DE
	LD	L,A
	LD	H,0
	ADD	HL,HL		; x2
	ADD	HL,HL		; x4
	ADD	HL,HL		; x8
	LD	E,L
	LD	D,H
	ADD	HL,HL		; x16
	ADD	HL,HL		; x32
	ADD	HL,DE		; x40
	LD	A,(WIDTH)
	CP	80
	JR	C,ROWAD1
	ADD	HL,HL		; x80
ROWAD1:	LD	DE,TEXTV
	ADD	HL,DE
	POP	DE
	RET
; HL = the V-RAM address of column CSRX, row CSRY  (?PONT)
QPONT:	PUSH	DE
	LD	A,(CSRY)
	CALL	ROWADR
	LD	A,(CSRX)
	LD	E,A
	LD	D,0
	ADD	HL,DE
	POP	DE
	RET

; clear rows B (first) to C (last), and their row-joins.  Keeps all but AF
CLROWS:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	A,C
	SUB	B
	INC	A		; rows
	LD	E,A
	LD	A,B
	CALL	ROWADR
	PUSH	HL
	LD	A,(WIDTH)
	LD	D,A
	LD	A,(E8SH)	; the window open and shut by hand, and no stack in between: a program may have its stack
	IF	MZ80B		;   under the window (GOLGO 13: SP = DEFFh, then CALL 0CEEh).  (VOPEN / VCLOSE end in a RET)
	OR	80H
	ELSE
	OR	0C0H
	ENDIF
	OUT	(PIOA),A
CLRW1:	LD	C,D		; a row
CLRW2:	LD	(HL),0
	INC	HL
	DEC	C
	JR	NZ,CLRW2
	DEC	E
	JR	NZ,CLRW1
	LD	A,(E8SH)
	OUT	(PIOA),A
	POP	HL
	POP	BC
	PUSH	BC
	LD	HL,CONT		; row-joins
	LD	E,B
	LD	D,0
	ADD	HL,DE
	LD	A,C
	SUB	B
	INC	A
CLRW3:	LD	(HL),0
	INC	HL
	DEC	A
	JR	NZ,CLRW3
	POP	BC
	POP	DE
	POP	HL
	RET

; clear the whole screen, cursor to the scrolling area's top (CONSOLE C)
CLS:	PUSH	BC
	LD	B,0
	LD	C,ROWS-1
	CALL	CLROWS
	POP	BC
	JR	HOME
; clear the scrolling area, cursor to its top (CLR, CHR$(6))
CLSA:	PUSH	BC
	LD	A,(SCTOP)
	LD	B,A
	LD	A,(SCBOT)
	LD	C,A
	CALL	CLROWS
	POP	BC
HOME:	XOR	A
	LD	(CSRX),A
	LD	A,(SCTOP)
	LD	(CSRY),A
	RET

; scroll the scrolling area up by its first logical line (the rows that go on from its first row go too)
;   -> A = the rows it went up by.  Keeps all but AF
SCROLL:	PUSH	BC
	LD	A,(SCTOP)
	LD	C,A
	LD	A,(SCBOT)
	SUB	C
	LD	B,A		; at most all the area's rows
	LD	C,1
	LD	A,(SCTOP)
SCROL1:	INC	A
	PUSH	AF
	CALL	ISJOIN
	JR	Z,SCROL2
	POP	AF
	INC	C
	DJNZ	SCROL1
	PUSH	AF
SCROL2:	POP	AF
	LD	B,C
SCROL3:	CALL	SCRL1R
	DJNZ	SCROL3
	LD	A,C
	POP	BC
	RET
; scroll the scrolling area up one row
SCRL1R:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	A,(SCTOP)
	CALL	ROWADR
	EX	DE,HL		; DE = the top row
	LD	A,(WIDTH)
	LD	L,A
	LD	H,0
	ADD	HL,DE		; HL = the row below it
	PUSH	HL
	LD	A,(SCBOT)
	CALL	ROWADR		; the bottom row: bytes to move = bottom - top
	OR	A
	SBC	HL,DE
	LD	B,H
	LD	C,L
	POP	HL
	CALL	VOPEN
	LD	A,B
	OR	C
	JR	Z,SCRL1
	LDIR
SCRL1:	CALL	VCLOSE
	LD	A,(SCTOP)	; the row-joins move up too
	LD	E,A
	LD	D,0
	LD	HL,CONT
	ADD	HL,DE
	LD	D,H
	LD	E,L
	INC	HL
	LD	A,(SCTOP)
	LD	C,A
	LD	A,(SCBOT)
	SUB	C
	JR	Z,SCRL2
	LD	C,A
	LD	B,0
	LDIR
SCRL2:	LD	A,(SCBOT)	; the new bottom row: empty
	LD	B,A
	LD	C,A
	CALL	CLROWS
	POP	BC
	POP	DE
	POP	HL
	RET

; row-join bits: A = row.  ISJOIN: Z = 0 when the row goes on from the row above
JOINP:	PUSH	DE		; -> HL = the byte
	LD	E,A
	LD	D,0
	LD	HL,CONT
	ADD	HL,DE
	POP	DE
	RET
ISJOIN:	PUSH	HL
	CALL	JOINP
	LD	A,(HL)
	OR	A
	POP	HL
	RET
SETJOIN:PUSH	HL
	CALL	JOINP
	LD	(HL),1
	POP	HL
	RET

; the cursor to the next row: below the scrolling area's last row, the area scrolls and the cursor is on its last row.
;   -> A = the new row.  Keeps all but AF
NXTROW:	LD	A,(SCBOT)
	PUSH	BC
	LD	B,A
	LD	A,(CSRY)
	CP	B
	POP	BC
	JR	NC,NXTR1
	INC	A
	LD	(CSRY),A
	RET
NXTR1:	CALL	SCROLL		; the cursor to the first row after what is left
	PUSH	BC
	LD	B,A
	LD	A,(SCBOT)
	INC	A
	SUB	B
	POP	BC
	LD	(CSRY),A
	RET

; LETNL: to the start of the next row (scrolls at the area's bottom).  Keeps all but AF
LETNL:	LD	A,(PDEV)
	OR	A
	JP	NZ,LLETNL
	LD	(CSRX),A
LETNL1:	CALL	NXTROW		; a new line: past the rows that go on from this one (as MZ-1Z001 / SB-5520)
	CALL	ISJOIN
	JR	NZ,LETNL1
	RET

PRNTL:	POP	AF
	JP	LPRNT
; PRNTS: one space
PRNTS:	LD	A,20H
; PRNT: A = a character (1Eh-FFh) or a control code (00h-1Dh, as PRINT CHR$())
PRNT:	PUSH	AF		; (PRINT/P, LIST/P: to the printer)
	LD	A,(PDEV)
	OR	A
	JP	NZ,PRNTL
	POP	AF
	PUSH	HL
	PUSH	DE
	PUSH	BC
	PUSH	AF
	CP	1EH
	JP	C,PRCTL
PRCHR:	CALL	QPONT
	POP	AF
	PUSH	AF
	CALL	VOPEN
	LD	(HL),A
	CALL	VCLOSE
	; next column; past the last: on to the next row, which goes on from this one
	LD	A,(WIDTH)
	LD	B,A
	LD	A,(CSRX)
	INC	A
	CP	B
	JP	C,PRNT2
	XOR	A
	LD	(CSRX),A
	CALL	NXTROW
	CALL	SETJOIN
	JP	PRNTX
PRNT2:	LD	(CSRX),A
PRNTX:	POP	AF
	POP	BC
	POP	DE
	POP	HL
	RET
; control codes
PRCTL:	CP	0DH
	JP	Z,PRCR
	CP	1
	JP	Z,PRDOWN
	CP	2
	JP	Z,PRUP
	CP	3
	JP	Z,PRRIGHT
	CP	4
	JP	Z,PRLEFT
	CP	5
	JP	Z,PRHOME
	CP	6
	JP	Z,PRCLS
	CP	7
	JP	Z,PRDEL
	CP	8
	JP	Z,PRINST
	CP	9
	JP	Z,PRGRPH
	CP	0AH
	JP	Z,PRSLCK
	CP	0CH
	JP	Z,PRKANA
	CP	0EH
	JP	Z,PRMODE0
	CP	0FH
	JP	Z,PRKANA0
	JP	PRNTX		; the others: nothing
PRCR:	CALL	LETNL
	JP	PRNTX
PRDOWN:	LD	A,(SCBOT)	; at / below the area's last row: the area scrolls, the cursor stays
	LD	B,A
	LD	A,(CSRY)
	CP	B
	JP	C,PRDN1
	CALL	SCROLL		; (the cursor goes up with the rows above it, but the first)
	DEC	A
	LD	B,A
	LD	A,(CSRY)
	SUB	B
	LD	(CSRY),A
	JP	PRNTX
PRDN1:	INC	A
	LD	(CSRY),A
	JP	PRNTX
PRUP:	LD	A,(SCTOP)	; only below the area's first row
	LD	B,A
	LD	A,(CSRY)
	CP	B
	JP	Z,PRNTX
	JP	C,PRNTX
	DEC	A
	LD	(CSRY),A
	JP	PRNTX
PRRIGHT:LD	A,(WIDTH)
	LD	B,A
	LD	A,(CSRX)
	INC	A
	CP	B
	JP	C,PRRT1
	XOR	A
	LD	(CSRX),A
	CALL	NXTROW
	JP	PRNTX
PRRT1:	LD	(CSRX),A
	JP	PRNTX
PRLEFT:	LD	A,(CSRX)
	OR	A
	JP	Z,PRLF1
	DEC	A
	LD	(CSRX),A
	JP	PRNTX
PRLF1:	LD	A,(SCTOP)
	LD	B,A
	LD	A,(CSRY)
	CP	B
	JP	Z,PRNTX
	JP	C,PRNTX
	DEC	A
	LD	(CSRY),A
	LD	A,(WIDTH)
	DEC	A
	LD	(CSRX),A
	JP	PRNTX
PRHOME:	CALL	HOME
	JP	PRNTX
PRCLS:	CALL	CLSA
	JP	PRNTX
; DEL: the character left of the cursor goes, the rest of the row moves left
PRDEL:	LD	A,(CSRX)
	OR	A
	JP	Z,PRNTX		; (at the row's start: nothing, for now)
	DEC	A
	LD	(CSRX),A
	CALL	QPONT		; HL = the place
	LD	A,(CSRX)
	LD	C,A
	LD	A,(WIDTH)
	DEC	A
	SUB	C		; characters to move
	CALL	VOPEN
	JP	Z,PRDEL2
	LD	C,A
	LD	B,0
	LD	D,H
	LD	E,L
	INC	HL
	LDIR
	EX	DE,HL
PRDEL2:	LD	(HL),0
	CALL	VCLOSE
	JP	PRNTX
; INST: a space at the cursor, the rest of the row moves right
PRINST:	CALL	QPONT
	LD	A,(CSRX)
	LD	C,A
	LD	A,(WIDTH)
	DEC	A
	SUB	C
	CALL	VOPEN
	JP	Z,PRIN2
	PUSH	HL
	LD	C,A
	LD	B,0
	ADD	HL,BC		; the row's last place
	LD	D,H
	LD	E,L
	DEC	HL
	LDDR
	POP	HL
PRIN2:	LD	(HL),0
	CALL	VCLOSE
	JP	PRNTX
PRGRPH:	LD	C,1		; GRPH, SFT LOCK, kana: one mode at a time (as MZ-1Z001: GRPH while kana is GRPH;
	JR	PRMODE		;  the same key again: none)
PRSLCK:	LD	C,2
	JR	PRMODE
PRKANA:	LD	C,4
PRMODE:	CALL	KMSET		; (kmset.asm)
	JP	PRNTX
PRMODE0:XOR	A
	LD	(KMODE),A
	JP	PRNTX
PRKANA0:LD	A,(KMODE)
	AND	0FBH
	LD	(KMODE),A
	JP	PRNTX

; MSG: DE -> characters up to 0Dh (not printed).  Keeps all registers
MSG:	PUSH	AF
	PUSH	DE
MSG1:	LD	A,(DE)
	CP	0DH
	JR	Z,MSG2
	CALL	PRNT
	INC	DE
	JR	MSG1
MSG2:	POP	DE
	POP	AF
	RET

; ======================================================================
;  the keyboard
; ======================================================================
; read key row A (0-11) -> A (1 = down)
KROW:	PUSH	BC
	LD	C,A
	IF	MZ80B		; (SB-5520: port A read back and put back as it was: a window machine code opened stays open)
	IN	A,(PIOA)
	LD	B,A
	ELSE
	LD	A,(E8SH)
	ENDIF
	AND	0E0H
	OR	10H
	OR	C
	OUT	(PIOA),A
	IN	A,(PIOB)
	CPL
	LD	C,A
	IF	MZ80B
	LD	A,B
	ELSE
	LD	A,(E8SH)
	ENDIF
	OUT	(PIOA),A
	LD	A,C
	POP	BC
	RET

; BRKEY: Z = 1 when BREAK is down.  MZ-2000: as MZ-1Z001 does it on the real machine: key row 3 read (BREAK is its bit 7).
;   Port E1h's bit 7 is not BREAK alone there: it follows whatever key row was chosen last (a key on bit 7 of that row read
;   as BREAK: G, O, W, 7, comma ... ended the line typed)
	IF	MZ80B
BRKEY:	IN	A,(PPIB)
	AND	80H
	RET
	ELSE
BRKEY:	LD	A,3
	CALL	KROW		; 1 = down
	CPL
	AND	80H
	RET
	ENDIF

; GETKY: the character of the key down (rows 0-10), 00h when none.  No repeat control, no echo
GETKY:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	A,11
	CALL	KROW
	AND	4		; SHIFT
	LD	HL,KEYTAB
	JR	Z,GETK0
	LD	HL,KEYTABS
GETK0:	LD	B,0		; row
GETK1:	LD	A,B
	CALL	KROW
	OR	A
	JR	NZ,GETK3
GETK2:	LD	DE,8
	ADD	HL,DE
	INC	B
	LD	A,B
	CP	12
	JR	C,GETK1
	XOR	A
	JR	GETKX
GETK3:	LD	C,A		; the bits down: the lowest that types a character
	LD	E,0
GETK4:	SRL	C
	JR	C,GETK5
GETK6:	INC	E
	LD	A,E
	CP	8
	JR	C,GETK4
	JR	GETK2
GETK5:	PUSH	HL
	LD	D,0
	ADD	HL,DE
	CALL	KMAP		; (カナ / GRPH: their tables; kmap.asm)
	POP	HL
	OR	A
	JR	Z,GETK6
	LD	D,A
	LD	A,(KMODE)	; shift lock or CHANGE: letters the other way
	AND	0AH
	LD	A,D
	JR	Z,GETKX
	CP	'A'
	JR	C,GETKX
	CP	'Z'+1
	JR	C,GETK7
	CP	'a'
	JR	C,GETKX
	CP	'z'+1
	JR	NC,GETKX
GETK7:	XOR	20H
GETKX:	POP	BC
	POP	DE
	POP	HL
	RET

; wait for a key with repeat: -> A (BREAK -> 0Bh).  Shows the cursor (blinking) while waiting
KWAIT:	PUSH	HL
	PUSH	DE
	PUSH	BC
	CALL	QPONT
	CALL	VOPEN
	LD	A,(HL)
	CALL	VCLOSE
	LD	(CSRCH),A
	XOR	A		; the cursor shown at once (CBLINK: on, and the blink count)
	LD	(CSRON),A
	CALL	CBLINK
KW1:	CALL	BRKEY
	JR	NZ,KW1B
	LD	A,0BH
	JR	KW4
KW1B:	CALL	GETKYD		; (read twice: kmap.asm)
	OR	A
	JR	NZ,KW3
	XOR	A
	LD	(LASTK),A
KW2:	DEC	BC		; blink: the cursor on / off each CBLN rounds (about 0.33 s, as MZ-1Z001)
	LD	A,B
	OR	C
	JR	NZ,KW1
	CALL	CBLINK
	JR	KW1
KW3:	LD	D,A		; a key: new, or held long enough to repeat
	LD	A,(LASTK)
	CP	D
	JR	Z,KW5
	LD	A,D
	LD	(LASTK),A
	PUSH	HL
	LD	HL,1800H	; first repeat after a while
	CALL	KWSHC
	LD	(RPT),HL
	POP	HL
	LD	A,D
KW4:	PUSH	AF
	LD	A,(CSRCH)	; take the cursor away
	CALL	VOPEN
	LD	(HL),A
	CALL	VCLOSE
	POP	AF
	POP	BC
	POP	DE
	POP	HL
	RET
KW5:	PUSH	HL
	LD	HL,(RPT)
	DEC	HL
	LD	(RPT),HL
	LD	A,H
	OR	L
	POP	HL
	JR	NZ,KW2
	PUSH	HL
	LD	HL,0300H	; then repeats quicker
	CALL	KWSHC
	LD	(RPT),HL
	POP	HL
	LD	A,D
	JR	KW4
; HL = SHRPT when D is a cursor key (1-4) with SHIFT down: it repeats at once and fast (as MZ-1Z001)
KWSHC:	LD	A,D
	DEC	A
	CP	4
	RET	NC
	LD	A,11
	CALL	KROW
	AND	4
	RET	Z
	LD	HL,SHRPT
	RET
SHRPT	EQU	49

; wait until BREAK is let go
BRKUP:	CALL	BRKEY
	JR	Z,BRKUP
	RET

; GETL: a line from the keyboard into DE (screen editor: CR takes the whole logical line the cursor is on),
;   at most (GETLN) characters with the 0Dh.  BREAK: 0Bh at (DE).
GETL:	PUSH	HL
	PUSH	DE
	PUSH	BC
	PUSH	AF
GETL1:	CALL	GETLK
	CP	0BH
	JR	Z,GETLB
	CP	0DH
	JR	Z,GETLC
	CP	9
	JR	NC,GETL2
	CALL	PRNT		; cursor moves, HOME, CLR, DEL, INST
	JR	GETL1
GETL2:	CP	20H
	JR	NC,GETL3
	CP	9		; GRPH, SFT LOCK, kana: the mode (and the cursor's character) changes
	JR	Z,GETL3
	CP	0AH
	JR	Z,GETL3
	CP	0CH
	JR	NZ,GETL1
GETL3:	CALL	PRNT
	JR	GETL1
; the next key for GETL: a function key types its text (7Fh in it: CR)
GETLK:	PUSH	HL
	LD	HL,(KEYP)
	LD	A,H
	OR	L
	JR	Z,GETLK2
	LD	A,(HL)
	INC	HL
	CP	0DH
	JR	NZ,GETLK1
	LD	HL,0		; the text is done
	LD	(KEYP),HL
	POP	HL
	JP	GETLK
GETLK1:	LD	(KEYP),HL
	POP	HL
	CP	7FH
	RET	NZ
	LD	A,0DH
	RET
GETLK2:	POP	HL
	CALL	KWAIT
	CALL	KPIC		; (kpic.asm: SHIFT+GRPH, and the control pictures: they go on at GETLK)
	CP	10H
	RET	C
	CP	1AH
	RET	NC
	PUSH	HL		; F1-F10: its text
	PUSH	BC
	SUB	10H
	LD	B,A
	LD	HL,DKTAB
	INC	B
GETLK3:	DEC	B
	JR	Z,GETLK5
GETLK4:	LD	A,(HL)
	INC	HL
	CP	0DH
	JR	NZ,GETLK4
	JR	GETLK3
GETLK5:	LD	(KEYP),HL
	POP	BC
	POP	HL
	JP	GETLK
GETLB:	CALL	BRKUP
	LD	A,0BH
	LD	(DE),A
	CALL	LETNL
	JP	GETLX
; CR: the logical line = the cursor's row, back up over joined rows, on through rows that go on from it
GETLC:	CALL	KMCR		; CR: the mode ends (kmset.asm)
	LD	A,(CSRY)
	LD	C,A
GETLC1:	LD	A,C
	OR	A
	JR	Z,GETLC2
	CALL	ISJOIN
	JR	Z,GETLC2
	DEC	C
	JR	GETLC1
GETLC2:	LD	A,C
	LD	(CSRY),A	; from the start row
	XOR	A
	LD	(CSRX),A
	CALL	QPONT		; HL = V-RAM
	LD	A,(GETLN)
	DEC	A
	LD	B,A		; room (without the 0Dh)
	LD	A,(CSRY)
	LD	C,A		; the row being read
	PUSH	DE		; the line's start (for trimming)
GETLC3:	LD	A,(WIDTH)
	LD	(TMPC),A
GETLC4:	CALL	VOPEN
	LD	A,(HL)
	CALL	VCLOSE
	INC	HL
	OR	A
	JR	NZ,GETLC5
	LD	A,20H		; an empty place reads as a space
GETLC5:	INC	B
	DEC	B
	JR	Z,GETLC6	; no room: drop it
	LD	(DE),A
	INC	DE
	DEC	B
GETLC6:	LD	A,(TMPC)
	DEC	A
	LD	(TMPC),A
	JR	NZ,GETLC4
	LD	A,C		; the row is done: does the next row go on from it?
	CP	ROWS-1
	JR	NC,GETLC7
	INC	A
	CALL	ISJOIN
	JR	Z,GETLC7
	INC	C
	JR	GETLC3
GETLC7:	POP	HL		; trim the spaces at the end (not past the start)
	IF	MZ80B
	ELSE
	PUSH	DE		; (the end of what was read)
	ENDIF
GETLC8:	LD	A,E
	CP	L
	JR	NZ,GETLC9
	LD	A,D
	CP	H
	JR	Z,GETLCA
GETLC9:	DEC	DE
	LD	A,(DE)
	CP	20H
	JR	Z,GETLC8
	INC	DE
GETLCA:	LD	A,0DH
	LD	(DE),A
	IF	MZ80B
	ELSE
	POP	HL		; the rest of the line's room is 0Dh too, and up to the end of what was read (as MZ-1Z001: 41 bytes for a row)
	LD	A,L
	SUB	E
	JR	Z,GETLCR
	LD	B,A
	LD	A,0DH
GETLCQ:	INC	DE
	LD	(DE),A
	DJNZ	GETLCQ
GETLCR:
	ENDIF
	LD	A,C		; the cursor to the row after the logical line
	LD	(CSRY),A
	CALL	LETNL
GETLX:	POP	AF
	IF	MZ80B
	ELSE
	LD	A,0DH		; (A = 0Dh on return, as MZ-1Z001)
	ENDIF
	POP	BC
	POP	DE
	POP	HL
	RET

; ======================================================================
;  hex helpers (as the manual)
; ======================================================================
ASC:	AND	0FH
	CP	10
	JR	C,ASC1
	ADD	A,7
ASC1:	ADD	A,30H
	RET
HEX:	SUB	30H
	RET	C
	CP	10
	CCF
	RET	NC		; 0-9
	SUB	7
	CP	10
	RET	C		; between '9' and 'A': error
	CP	16
	CCF
	RET
TWOHEX:	PUSH	BC
	LD	A,(DE)
	CALL	HEX
	JR	C,TWOHX
	RLCA
	RLCA
	RLCA
	RLCA
	LD	C,A
	INC	DE
	LD	A,(DE)
	DEC	DE
	CALL	HEX
	JR	C,TWOHX
	OR	C
TWOHX:	POP	BC
	RET
HLHEX:	PUSH	DE
	CALL	TWOHEX
	JR	C,HLHX
	LD	H,A
	INC	DE
	INC	DE
	CALL	TWOHEX
	LD	L,A
HLHX:	POP	DE
	RET

; ======================================================================
;  sound and the clock (to be done)
; ======================================================================

	INCLUDE	"basic.asm"
	INCLUDE	"eval.asm"
	INCLUDE	"run.asm"
	INCLUDE	"func.asm"
	INCLUDE	"math.asm"
	INCLUDE	"tape.asm"
	INCLUDE	"mon4.asm"
	INCLUDE	"clock.asm"
	INCLUDE	"fp.asm"
	IF	COLOR
	INCLUDE	"colour.asm"
	ENDIF
	INCLUDE	"kw.inc"
	INCLUDE	"keytab.inc"

	END
