; Copyright (c) 2026 nezipop -- MIT License (monitor/LICENSE)
; mon80k.asm -- the player's own monitor for the MZ-80K / MZ-1200, made to be used in place of SP-1002 (2026-12-10-),
;   and, assembled with MZ700 = 1, for the MZ-700 (MZP-700, in place of its monitor ROM; the same entries)
;   Clean room: written from the published entry table and calling rules, the hardware, and what SP-1002 is seen to do
;   from the outside when run in the player (monitor/NOTES.md).  No part of Sharp's code is used or was looked at.
;
;   Memory (as SP-1002, so that programs made for it find things where they expect them):
;     0000h-004Ah  the entries (the same addresses and registers as SP-1002)
;     1038h        JP to the clock's interrupt routine (programs read it and put their own there)
;     10F0h-116Fh  the tape header (attribute, name to 0Dh, size, load address, start address, comment)
;     1171h/1172h  the cursor's column / row
;     below 10F0h  the stack (programs are started with SP = 10F0h)
;
;   The MZ-700's differences (IF MZ700): its key matrix, the colour V-RAM (D800h), the clock (3.58 MHz: the tape's and
;   the bell's delays, counter 0 at CPU / 4, counter 1 at the line rate), the interrupt mask (8255 C bit 2), what PRNT
;   does with the codes below 20h, its commands (L, J).
;
;   Build: node monitor/tools/build.js  (tools/zasm.js; writes web/js/mon80k.js and web/js/mon700.js)

; (MZ700 is given by the build: 0 or 1)

; ---- hardware ----
VRAM	EQU	0D000H		; 40 x 25 display codes
CRAM	EQU	0D800H		; MZ-700: 40 x 25 colours (bits 6-4 the dots', 2-0 the background's: G R B)
COLOR	EQU	71H		;   white on blue
PPIA	EQU	0E000H		; 8255 A: bits 3-0 key row, bit 7 cursor blink restart
PPIB	EQU	0E001H		; 8255 B: the row's keys (0 = down)
PPIC	EQU	0E002H		; 8255 C: in 4 motor runs, 5 RDATA, 6 blink, 7 drawing
PPICW	EQU	0E003H		; 8255 control / bit set-reset
PIT0	EQU	0E004H
PIT1	EQU	0E005H
PIT2	EQU	0E006H
PITCW	EQU	0E007H
SPKG	EQU	0E008H		; bit 0: the speaker's gate

; ---- work area ----
HEADER	EQU	10F0H		; the tape header (128 bytes)
HNAME	EQU	10F1H
HSIZE	EQU	1102H
HLOAD	EQU	1104H
HEXEC	EQU	1106H
CSRX	EQU	1171H
CSRY	EQU	1172H
CSRL	EQU	1194H		; the place in the line as printed: counts on past a wrap (SP-1002's logical line, see NOTES)
TEMPW	EQU	119EH		; the tempo as SP-1002 keeps it: 8 - XTEMP's A (4 at power on)
MLEN	EQU	119FH		; MELDY's note length (0-9; 5 at power on), kept from one MELDY to the next
RATIO	EQU	11A1H		; 2: counter 0's count of the last note (MSTA sounds it)
LBUF	EQU	11B0H		; 40: the command line (GETL)
AMPM	EQU	11E0H		; the clock: 0 AM, 1 PM
VMODE	EQU	11E1H		; RBLK: 0 store the bytes, 1 compare them (VERFY)
VDIFF	EQU	11E2H		;   compare: 1 = a byte was different
KBELL	EQU	11E3H		; MZ-700: 1 = the bell on each key (the B command)
STACK	EQU	10F0H

COLS	EQU	40
ROWS	EQU	25
HALFDAY	EQU	43200		; seconds in 12 hours
	IF	MZ700
SECDIV	EQU	15700		; counter 1: the lines, 15.7 kHz -> one pulse a second
; (the MZ-700 makes each byte read from the ROM 1 T longer, fetches too (a real MZ-700, test/hw/VWAIT700): a DEC A / JR NZ
;   turn is 19 T, not 16; DEC BC / LD A,B / OR C / JR NZ 31 T, not 26)
WLH	EQU	83		; the write delays (DEC A loops, 19 T a turn): long high 1612 T, low 1670 T,
WLL	EQU	84		;   short high 816 T, low 890 T
WSH	EQU	42
WSL	EQU	44
RBITW	EQU	61		; RBIT: looks again about 1200 T after RDATA rises
BELLN	EQU	1016		; counter 0 (CPU / 4 = 894.9 kHz) / 1016 = 881 Hz
BELLW	EQU	6674		; 31 T a turn: about 58 ms
PITC0	EQU	36H		; counter 0's mode: square wave (as the MZ-700's monitor)
	ELSE
SECDIV	EQU	31250		; counter 1: 31.25 kHz -> one pulse a second
WLH	EQU	57		; the write delays (DEC A loops): long high, long low, short high, short low
WLL	EQU	58
WSH	EQU	29
WSL	EQU	30
RBITW	EQU	39
BELLN	EQU	1137		; 1 MHz / 1137
BELLW	EQU	6980
PITC0	EQU	34H		; counter 0's mode: rate generator
	ENDIF

; ---- the entries ----
	ORG	0000H
	JP	COLD		; 0000h
	JP	GETL		; 0003h  DE: buffer; a line from the keyboard (the screen's line, to 0Dh)
	JP	LETNL		; 0006h  new line
	JP	NL		; 0009h  new line unless at the line's start
	JP	PRNTS		; 000Ch  a space
	JP	PRNTT		; 000Fh  to the next tab (10, 20, 30)
	JP	PRNT		; 0012h  A: a character (0Dh and 11h-16h are controls)
	JP	MSG		; 0015h  DE: a message to 0Dh
	JP	MSGX		; 0018h  DE: a message to 0Dh, controls shown as characters
	JP	GETKY		; 001Bh  A: the key down now (0: none)
	JP	BRKEY		; 001Eh  Z: SHIFT + BREAK down
	JP	WRINF		; 0021h  write the header (10F0h) to the tape
	JP	WRDAT		; 0024h  write the body
	JP	RDINF		; 0027h  read a header into 10F0h
	JP	RDDAT		; 002Ah  read the body
	JP	VERFY		; 002Dh  compare the body with the tape
	JP	MELDY		; 0030h  DE: a melody
	JP	TIMST		; 0033h  A: 0 AM / 1 PM, DE: seconds -> the clock
	DB	0FFH,0FFH
	JP	1038H		; 0038h  the interrupt (the clock, or what a program puts at 1038h)
	JP	TIMRD		; 003Bh  -> A: AM / PM, DE: seconds
	JP	BELL		; 003Eh
	JP	XTEMP		; 0041h  A: the tempo
	JP	MSTA		; 0044h  start a tone
	JP	MSTP		; 0047h  stop it

; ---- power on ----
COLD:	DI
	IM	1
	LD	SP,STACK
	IF	MZ700
	OUT	(0E4H),A	; the banks as at power on: this ROM at 0000h, the V-RAM and I/O at D000h
	ENDIF
	LD	A,8AH		; 8255: A out, B in, C 7-4 in, C 3-0 out
	LD	(PPICW),A
	LD	A,01H		; PC0 = 1: the screen on
	LD	(PPICW),A
	LD	A,02H		; PC1 = 0: WDATA low
	LD	(PPICW),A
	LD	A,07H		; PC3 = 1: M-ON at rest
	LD	(PPICW),A
	IF	MZ700
	LD	A,05H		; PC2 = 1: INTMSK, counter 2's OUT2 reaches INT (the clock)
	LD	(PPICW),A
	ENDIF
	LD	A,0F9H
	LD	(PPIA),A
	LD	A,PITC0		; counter 0 (the speaker), not counting yet
	LD	(PITCW),A
	XOR	A
	LD	(SPKG),A
	LD	(AMPM),A
	LD	(RATIO),A
	LD	(RATIO+1),A
	LD	A,4
	LD	(TEMPW),A
	INC	A
	LD	(MLEN),A
	IF	MZ700
	XOR	A
	LD	(KBELL),A
	ENDIF
	LD	A,0C3H		; 1038h: JP CLKINT
	LD	(1038H),A
	LD	HL,CLKINT
	LD	(1039H),HL
	LD	A,16H
	CALL	PRNT
	LD	DE,MBANR
	CALL	MSG
; ---- the command line ----
CMD:	LD	SP,STACK
	CALL	NL
	LD	A,'*'
	CALL	PRNT
	LD	DE,LBUF
	CALL	GETL
	LD	HL,LBUF
	LD	A,(HL)
	CP	1BH		; SHIFT + BREAK
	JR	Z,CMD
	CP	'*'
	JR	NZ,CMD1
	INC	HL
CMD1:	LD	DE,KLOAD
	CALL	MATCH
	JR	Z,LOAD
	LD	DE,KGOTO
	CALL	MATCH
	JR	Z,GOTO
	IF	MZ700
	LD	A,(HL)		; the MZ-700's other commands: M, S, V, B
	INC	HL
	CP	'M'
	JP	Z,MCMD
	CP	'S'
	JP	Z,SCMD
	CP	'V'
	JP	Z,VCMD
	CP	'B'
	JP	Z,BCMD
	ENDIF
	JR	CMD
; does the line at HL start with the word at DE (to 0)?  Z: yes, HL after it
MATCH:	PUSH	HL
MATCH1:	LD	A,(DE)
	OR	A
	JR	Z,MATCH2
	CP	(HL)
	JR	NZ,MATCH3
	INC	HL
	INC	DE
	JR	MATCH1
MATCH2:	POP	AF		; (drop the saved HL)
	XOR	A
	RET
MATCH3:	POP	HL
	RET			; (NZ)
	IF	MZ700
KLOAD:	DB	"L",0		; L: load and run, J hhhh: jump
KGOTO:	DB	"J",0
	ELSE
KLOAD:	DB	"LOAD",0
KGOTO:	DB	"GOTO$",0
	ENDIF

; GOTO$hhhh: run from hhhh
GOTO:
	IF	MZ700
GOTO1:	LD	A,(HL)		; (J 1200 or J1200)
	CP	' '
	JR	NZ,GOTO2
	INC	HL
	JR	GOTO1
GOTO2:
	ENDIF
	CALL	HEX4
	JR	C,CMD
	LD	SP,STACK
	JP	(HL)
; 4 hex digits at HL -> HL (C: not 4 hex digits)
HEX4:	LD	B,4
	LD	DE,0
HEX41:	LD	A,(HL)
	SUB	'0'
	RET	C
	CP	10
	JR	C,HEX42
	SUB	'A'-'0'-10
	CP	10
	RET	C
	CP	16
	CCF
	RET	C
HEX42:	EX	DE,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	OR	L
	LD	L,A
	EX	DE,HL
	INC	HL
	DJNZ	HEX41
	EX	DE,HL
	OR	A
	RET

; LOAD: read the next file from the tape and run it
LOAD:	CALL	RDINF
	JR	C,LOADE
	LD	DE,MLOADG
	CALL	MSG
	LD	DE,HNAME
	CALL	MSG
	CALL	LETNL
	CALL	RDDAT
	JR	C,LOADE
	LD	HL,(HEXEC)
	LD	SP,STACK
	JP	(HL)
LOADE:	CP	2		; BREAK: back to the command line
	JP	Z,CMD
	CALL	NL
	LD	DE,MSUMER
	CALL	MSG
	JP	CMD

	IF	MZ700
; ---- the MZ-700's commands (as its owner's manual gives them) ----
; M hhhh: the memory from hhhh, a byte a line ("hhhh dd", the cursor on dd: type over it, CR); SHIFT + BREAK ends
MCMD:	CALL	SKIPSP
	CALL	HEX4
	JP	C,CMD
MCMD1:	CALL	NL
	CALL	PHEX4
	CALL	PRNTS
	LD	A,(HL)
	CALL	PHEX2
	LD	A,14H		; back onto the byte
	CALL	PRNT
	CALL	PRNT
	PUSH	HL
	LD	DE,LBUF
	CALL	GETL
	POP	HL
	LD	A,(LBUF)
	CP	1BH		; SHIFT + BREAK
	JP	Z,CMD
	PUSH	HL
	LD	HL,LBUF+5
	CALL	HEX2
	LD	A,L
	POP	HL
	JR	C,MCMD2		; (not two hex digits: the byte stays)
	LD	(HL),A
MCMD2:	INC	HL
	JR	MCMD1
; S ssss eeee xxxx: FILENAME? then the bytes ssss-eeee to the tape, to be run from xxxx
SCMD:	CALL	SKIPSP
	CALL	HEX4
	JP	C,CMD
	LD	(HLOAD),HL
	EX	DE,HL
	CALL	SKIPSP
	CALL	HEX4
	JP	C,CMD
	PUSH	DE
	LD	DE,(HLOAD)
	OR	A
	SBC	HL,DE
	INC	HL
	LD	(HSIZE),HL
	POP	HL
	CALL	SKIPSP
	CALL	HEX4
	JP	C,CMD
	LD	(HEXEC),HL
	CALL	NL
	LD	DE,MFNAME
	CALL	MSG
	LD	DE,LBUF
	CALL	GETL
	LD	A,(LBUF)
	CP	1BH
	JP	Z,CMD
	LD	HL,LBUF+10	; the name (after "FILENAME? "), to 16 characters
	LD	DE,HNAME
	LD	B,16
SCMD1:	LD	A,(HL)
	CP	0DH
	JR	Z,SCMD2
	LD	(DE),A
	INC	HL
	INC	DE
	DJNZ	SCMD1
SCMD2:	INC	B		; the rest of the 17 bytes: 0Dh
SCMD3:	LD	A,0DH
	LD	(DE),A
	INC	DE
	DJNZ	SCMD3
	LD	A,1		; a machine-code file
	LD	(HEADER),A
	CALL	WRINF
	JP	C,CMD
	LD	DE,MWRIT
	CALL	MSG
	LD	DE,HNAME
	CALL	MSG
	CALL	LETNL
	CALL	WRDAT
	JP	C,CMD
MOKCMD:	LD	DE,MOK
	CALL	MSG
	JP	CMD
; V: the next file on the tape compared with the memory it came from
VCMD:	CALL	RDINF
	JP	C,LOADE
	CALL	VERFY
	JP	C,LOADE
	CALL	NL
	JR	MOKCMD
; B: the bell on each key, on / off
BCMD:	LD	A,(KBELL)
	XOR	1
	LD	(KBELL),A
	JP	CMD
; spaces at HL skipped
SKIPSP:	LD	A,(HL)
	CP	' '
	RET	NZ
	INC	HL
	JR	SKIPSP
; 2 hex digits at HL -> L (C: not 2 hex digits)
HEX2:	LD	B,2
	LD	DE,0
	JP	HEX41
; HL / A as hex digits on the screen
PHEX4:	LD	A,H
	CALL	PHEX2
	LD	A,L
PHEX2:	PUSH	AF
	RRCA
	RRCA
	RRCA
	RRCA
	CALL	PHEX1
	POP	AF
PHEX1:	AND	0FH
	ADD	A,90H
	DAA
	ADC	A,40H
	DAA
	JP	PRNT
MFNAME:	DB	"FILENAME? ",0DH
MWRIT:	DB	"WRITING ",0DH
MOK:	DB	"OK",0DH
MBANR:	DB	"**  MONITOR MZP-700  **",0DH
	ELSE
MBANR:	DB	"**  MONITOR MZP-80K  **",0DH
	ENDIF
MLOADG:	DB	"LOADING ",0DH
MSUMER:	DB	"CHECK SUM ER.",0DH
MPLAY:	DB	" PLAY",0DH
MRECPL:	DB	" RECORD.PLAY",0DH

; ---- the screen ----
; A: a character -> the screen
PRNT:	PUSH	AF
	PUSH	BC
	PUSH	DE
	PUSH	HL
	CALL	PRNT0
POPALL:	POP	HL
	POP	DE
	POP	BC
	POP	AF
	RET
PRNT0:	CP	20H
	JR	NC,PRNT1
	CP	0DH
	JP	Z,CRLF
	SUB	11H
	IF	MZ700
	JR	C,PRNT00	; (the MZ-700's monitor shows the other codes as a space)
	CP	6
	JR	NC,PRNT00
	ELSE
	RET	C
	CP	6
	RET	NC
	ENDIF
	LD	HL,CTLTAB
	ADD	A,A
	LD	E,A
	LD	D,0
	ADD	HL,DE
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	JP	(HL)
CTLTAB:	DW	CDOWN,CUP,CRIGHT,CLEFT,CHOME,CCLR
	IF	MZ700
PRNT00:	XOR	A
	JR	PUTD
	ENDIF
PRNT1:	SUB	20H
	LD	E,A
	LD	D,0
	LD	HL,ASCTAB
	ADD	HL,DE
	LD	A,(HL)
; A: a display code -> the cursor's place, and the cursor on
PUTD:	PUSH	AF
	CALL	CADDR
	POP	AF
	LD	(HL),A
CRIGHT:	LD	HL,CSRL
	INC	(HL)
	LD	HL,CSRX
	INC	(HL)
	LD	A,(HL)
	CP	COLS
	RET	C
CRLF:	XOR	A
	LD	(CSRX),A
	LD	(CSRL),A
CDOWN:	LD	HL,CSRY
	LD	A,(HL)
	CP	ROWS-1
	JR	NC,SCROLL
	INC	(HL)
	RET
CUP:	LD	HL,CSRY
	LD	A,(HL)
	OR	A
	RET	Z
	DEC	(HL)
	RET
CLEFT:	LD	HL,CSRX
	LD	A,(HL)
	OR	A
	JR	Z,CLEFT1
	DEC	(HL)
	RET
CLEFT1:	LD	A,(CSRY)
	OR	A
	RET	Z
	LD	(HL),COLS-1
	JR	CUP
CCLR:	LD	HL,VRAM
	LD	DE,VRAM+1
	LD	BC,COLS*ROWS-1
	LD	(HL),0
	LDIR
	IF	MZ700
	LD	HL,CRAM		; and the colours white on blue
	LD	DE,CRAM+1
	LD	BC,COLS*ROWS-1
	LD	(HL),COLOR
	LDIR
	ENDIF
CHOME:	XOR	A
	LD	(CSRX),A
	LD	(CSRY),A
	LD	(CSRL),A
	RET
SCROLL:	LD	HL,VRAM+COLS
	LD	DE,VRAM
	LD	BC,COLS*(ROWS-1)
	LDIR
	LD	H,D
	LD	L,E
	INC	DE
	LD	(HL),0
	LD	BC,COLS-1
	LDIR
	RET
; the cursor's address in V-RAM -> HL (A, DE broken)
CADDR:	LD	A,(CSRY)
	LD	L,A
	LD	H,0
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,HL
	LD	D,H
	LD	E,L
	ADD	HL,HL
	ADD	HL,HL
	ADD	HL,DE
	LD	A,(CSRX)
	LD	E,A
	LD	D,VRAM/256
	ADD	HL,DE
	RET

LETNL:	PUSH	AF
	LD	A,0DH
	CALL	PRNT
	POP	AF
	RET
NL:	PUSH	AF
	LD	A,(CSRX)
	OR	A
	CALL	NZ,LETNL
	POP	AF
	RET
PRNTS:	LD	A,' '
	JP	PRNT
PRNTT:	LD	A,(CSRX)
	CP	30
	JR	NC,LETNL
PRNTT1:	CALL	PRNTS
	LD	A,(CSRX)
	CP	10
	JR	Z,PRNTT2
	CP	20
	JR	Z,PRNTT2
	CP	30
	JR	NZ,PRNTT1
PRNTT2:	XOR	A
	RET
; DE: a message to 0Dh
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
; DE: a message to 0Dh; 11h-16h shown as their own characters
MSGX:	PUSH	AF
	PUSH	BC
	PUSH	DE
	PUSH	HL
MSGX1:	LD	A,(DE)
	CP	0DH
	JR	Z,MSGX3
	CP	11H
	JR	C,MSGX2
	CP	17H
	JR	NC,MSGX2
	ADD	A,0C1H-11H	; 11h-16h -> display C1h-C6h
	PUSH	DE
	CALL	PUTD
	POP	DE
	INC	DE
	JR	MSGX1
MSGX2:	CALL	PRNT
	INC	DE
	JR	MSGX1
MSGX3:	JP	POPALL

; ---- the keyboard ----
; the key down now -> A (0: none).  BC, DE, HL kept
GETKY:	PUSH	BC
	PUSH	HL
	LD	B,0
GETKY1:	LD	A,B
	OR	0F0H
	LD	(PPIA),A
	LD	A,(PPIB)
	CPL
	LD	C,A
	LD	A,B
	CP	8
	LD	A,C
	JR	NZ,GETKY2
	AND	0FEH		; (SHIFT is not a key of its own)
GETKY2:	OR	A
	JR	NZ,GETKY3
	INC	B
	LD	A,B
	CP	10
	JR	C,GETKY1
	XOR	A
	JR	GETKY6
	IF	MZ700
GETKY3:	LD	C,7		; the highest bit down
GETKY4:	RLCA
	JR	C,GETKY5
	DEC	C
	JR	GETKY4
	ELSE
GETKY3:	LD	C,0		; the lowest bit down
GETKY4:	RRCA
	JR	C,GETKY5
	INC	C
	JR	GETKY4
	ENDIF
GETKY5:	LD	A,B		; table index = row * 8 + bit
	ADD	A,A
	ADD	A,A
	ADD	A,A
	ADD	A,C
	LD	C,A
	LD	B,0
	LD	HL,KEYN
	LD	A,0F8H		; SHIFT?
	LD	(PPIA),A
	LD	A,(PPIB)
	RRCA
	JR	C,GETKY7
	LD	HL,KEYS
GETKY7:	ADD	HL,BC
	LD	A,(HL)
GETKY6:	POP	HL
	POP	BC
	RET
; Z: SHIFT and BREAK down (A = 0); else NZ
BRKEY:	LD	A,0F8H
	LD	(PPIA),A
	LD	A,(PPIB)
	IF	MZ700
	AND	81H		; SHIFT (bit 0) and BREAK (bit 7) of row 8
	RET	Z		; (A = 0, Z)
	ELSE
	RRCA
	JR	C,BRKEY1
	LD	A,0F9H
	LD	(PPIA),A
	LD	A,(PPIB)
	AND	08H
	RET	Z		; (A = 0, Z)
	ENDIF
BRKEY1:	LD	A,1
	OR	A
	RET

; DE: buffer (41 bytes).  A line typed on the screen: the cursor's row as characters, the blanks at its end and a
;   41st byte 0Dh
GETL:	PUSH	AF
	PUSH	BC
	PUSH	DE
	PUSH	HL
GETL1:	CALL	CADDR
	LD	C,(HL)
	LD	(HL),0EFH	; the cursor
GETL2:	CALL	GETKY		; the keys up first
	OR	A
	JR	NZ,GETL2
GETL3:	CALL	GETKY
	OR	A
	JR	Z,GETL3
	IF	MZ700
	PUSH	AF		; (the B command: the bell on each key)
	LD	A,(KBELL)
	OR	A
	CALL	NZ,BELL
	POP	AF
	ENDIF
	LD	(HL),C
	CP	66H		; CR
	JR	Z,GETLCR
	CP	64H		; SHIFT + BREAK
	JR	Z,GETLBK
	CP	60H
	JR	Z,GETLDL
	CP	61H
	JR	Z,GETLIN
	CALL	PRNT
	JR	GETL1
GETLBK:	POP	HL
	POP	DE
	PUSH	DE
	PUSH	HL
	LD	A,1BH
	LD	(DE),A
	INC	DE
	LD	A,0DH
	LD	(DE),A
	CALL	LETNL
	JP	POPALL
GETLCR:	XOR	A
	LD	(CSRX),A
	CALL	CADDR		; the row's start
	POP	BC		; (HL, not needed)
	POP	DE
	PUSH	DE
	PUSH	BC
	LD	B,COLS
GETLC1:	PUSH	HL
	LD	L,(HL)
	LD	H,0
	PUSH	DE
	LD	DE,DSPTAB
	ADD	HL,DE
	POP	DE
	LD	A,(HL)
	LD	(DE),A
	POP	HL
	INC	HL
	INC	DE
	DJNZ	GETLC1
	LD	A,0DH		; and a 0Dh after them (41 bytes)
	LD	(DE),A
	LD	B,COLS		; the blanks at the end -> 0Dh
GETLC2:	DEC	DE
	LD	A,(DE)
	CP	' '
	JR	NZ,GETLC3
	LD	A,0DH
	LD	(DE),A
	DJNZ	GETLC2
GETLC3:	CALL	LETNL
	JP	POPALL
GETLDL:	LD	A,(CSRX)	; DEL: the character left of the cursor goes, the rest of the row moves left
	OR	A
	JR	Z,GETL1
	CALL	CADDR
	LD	D,H
	LD	E,L
	DEC	DE
	LD	A,(CSRX)
	CPL
	ADD	A,COLS+1	; COLS - X
	LD	C,A
	LD	B,0
	LDIR
	DEC	HL
	LD	(HL),0
	LD	HL,CSRX
	DEC	(HL)
	JP	GETL1
GETLIN:	LD	A,(CSRX)	; INST: a blank at the cursor, the rest of the row moves right
	CP	COLS-1
	JR	NC,GETLI1
	CPL
	ADD	A,COLS		; 39 - X: the characters that move
	PUSH	AF
	CALL	CADDR
	LD	A,(CSRX)
	CPL
	ADD	A,COLS-1	; 38 - X
	LD	E,A
	LD	D,0
	ADD	HL,DE		; column 38
	LD	D,H
	LD	E,L
	INC	DE
	POP	AF
	LD	C,A
	LD	B,0
	LDDR
GETLI1:	CALL	CADDR
	LD	(HL),0
	JP	GETL1

; ---- the tape ----
; the motor on; the message DE ("PLAY", "RECORD.PLAY") until it runs.  C: BREAK (A = 2)
MOTON:	LD	A,(PPIC)
	AND	10H
	RET	NZ
	LD	A,06H		; M-ON: a pulse 0 -> 1
	LD	(PPICW),A
	LD	B,0
	DJNZ	$
	LD	A,07H
	LD	(PPICW),A
	LD	B,0
MOTON1:	LD	A,(PPIC)
	AND	10H
	RET	NZ
	DJNZ	MOTON1
	PUSH	DE
	CALL	NL
	LD	A,0C0H
	CALL	PUTD
	POP	DE
	CALL	MSG
	CALL	LETNL
MOTON2:	LD	A,(PPIC)
	AND	10H
	RET	NZ
	CALL	BRKEY
	JR	NZ,MOTON2
ERRBRK:	LD	A,2		; BREAK: A = 2, Z and C (as SP-1002)
	CP	A
	SCF
	RET
; the motor off (if it runs)
MOTOF:	LD	A,(PPIC)
	AND	10H
	RET	Z
	LD	A,06H
	LD	(PPICW),A
	LD	B,0
	DJNZ	$
	LD	A,07H
	LD	(PPICW),A
	RET

; one pulse from the tape -> C flag (1: long).  Waits for RDATA to rise, then looks again 680 T later: a long pulse
;   (high 940 T) is still high, a short one (480 T) has fallen.  A broken
RBIT:	LD	A,(PPIC)
	AND	20H
	JR	NZ,RBIT
RBIT1:	LD	A,(PPIC)
	AND	20H
	JR	Z,RBIT1
	LD	A,RBITW
RBIT2:	DEC	A
	JR	NZ,RBIT2
	LD	A,(PPIC)
	AND	20H
	ADD	A,0E0H
	RET
; the next byte (a long, then 8 bits from the top) -> A; DE += its 1 bits.  RBYTE: more than 30 short pulses before
;   the long = not a byte (we are in the gap before the block's copy): C.  RBYTEW: any number of them
RBYTE:	PUSH	BC
	LD	B,30
RBYTE1:	CALL	RBIT
	JR	C,RBYTE4
	DJNZ	RBYTE1
	POP	BC
	SCF
	RET
RBYTEW:	PUSH	BC
RBYTE0:	CALL	RBIT
	JR	NC,RBYTE0
RBYTE4:	LD	B,8
RBYTE2:	CALL	RBIT
	JR	NC,RBYTE3
	INC	DE		; (INC DE keeps the C flag)
RBYTE3:	RL	C
	DJNZ	RBYTE2
	LD	A,C
	POP	BC
	OR	A		; (NC)
	RET
; a tape mark: 15 or more long, then 15 or more short, then the long that ends it.  C: BREAK (A = 2)
;   D = 0: a header's mark (40 long, 40 short): 30 or more long.  D = FFh: a body's (20 long, 20 short): fewer than 30.
;   The other kind of mark is passed over, so the body is read from where the head is even if a header comes first
;   (a program that reads its next part with RDATA alone, its header left on the tape: 2026-12-10, Baryon)
SYNC:	LD	C,0
SYNC1:	CALL	BRKEY
	JR	Z,SYNCB
	CALL	RBIT
	JR	NC,SYNC2
	INC	C
	JR	NZ,SYNC1
	DEC	C		; (stays at 255)
	JR	SYNC1
SYNC2:	LD	A,C
	CP	15
	JR	C,SYNC
	CP	30		; C: fewer than 30 longs (a body's mark)
	SBC	A,A		; FFh: a body's, 0: a header's
	XOR	D
	JR	NZ,SYNC		; not the kind asked for
	LD	C,1		; shorts
SYNC3:	CALL	RBIT
	JR	C,SYNC4
	INC	C
	JR	NZ,SYNC3
	DEC	C
	JR	SYNC3
SYNC4:	LD	A,C
	CP	15
	JR	C,SYNC5
	OR	A		; (NC)
	RET
SYNC5:	LD	C,1		; that long begins a new run of longs
	JR	SYNC1
SYNCB:	JP	ERRBRK
; a block of BC bytes to HL (VMODE 1: compared with HL instead, VDIFF set if different), then its checksum (2 bytes,
;   high first) and a long.  NZ: the checksum is wrong
RBLK:	XOR	A
	LD	(VDIFF),A
	LD	DE,0
	LD	A,B
	OR	C
	JR	Z,RBLK2
	CALL	RBYTEW		; (the first byte: after the mark, or after the gap before the copy)
	JR	RBLK5
RBLK1:	CALL	RBYTE
	JR	C,RBLKX
RBLK5:	PUSH	AF
	LD	A,(VMODE)
	OR	A
	JR	NZ,RBLK3
	POP	AF
	LD	(HL),A
	JR	RBLK4
RBLK3:	POP	AF
	CP	(HL)
	JR	Z,RBLK4
	LD	A,1
	LD	(VDIFF),A
RBLK4:	INC	HL
	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,RBLK1
RBLK2:	PUSH	DE
	CALL	RBYTE
	LD	H,A
	CALL	NC,RBYTE
	LD	L,A
	POP	DE
	JR	C,RBLKX
	CALL	RBIT		; the long after it
	OR	A
	SBC	HL,DE
	RET
RBLKX:	OR	1		; (pulses missing: NZ)
	RET
; a block as written: its mark, the block, and if the checksum is wrong, the copy after it.  C: A = 1 checksum, 2 BREAK
RBLKC:	PUSH	HL
	PUSH	BC
	CALL	SYNC
	JR	C,RBLKC2
	POP	BC
	POP	HL
	PUSH	HL
	PUSH	BC
	CALL	RBLK
	JR	Z,RBLKC1
	POP	BC
	POP	HL
	CALL	RBLK		; the copy
	RET	Z
ERRSUM:	LD	A,1		; checksum: A = 1, Z and C (as SP-1002)
	CP	A
	SCF
	RET
RBLKC1:	POP	BC
	POP	HL
	RET
RBLKC2:	POP	BC
	POP	HL
	RET

; RDINF: the next header -> 10F0h.  C: error (A = 1 checksum, 2 BREAK)
RDINF:	PUSH	BC
	PUSH	DE
	PUSH	HL
	DI
	LD	DE,MPLAY
	CALL	MOTON
	JR	C,RDEND
	XOR	A
	LD	(VMODE),A
	LD	HL,HEADER
	LD	BC,128
	LD	D,0		; (a header's mark)
	CALL	RBLKC
	JR	C,RDEND
	CALL	MOTOF		; (SP-1002 stops it after the header too)
	JR	RDOK
; RDDAT: the body -> (1104h), (1102h) bytes.  C: error
RDDAT:	PUSH	BC
	PUSH	DE
	PUSH	HL
	DI
	LD	DE,MPLAY
	CALL	MOTON
	JR	C,RDEND
	XOR	A		; (store)
	LD	(VMODE),A
	LD	HL,(HLOAD)
	LD	BC,(HSIZE)
	LD	D,0FFH		; (a body's mark)
	CALL	RBLKC
	JR	C,RDEND
	CALL	MOTOF
RDOK:	XOR	A
RDEND:	PUSH	AF
	JR	NC,RDEND1
	CALL	MOTOF
RDEND1:	POP	AF
	POP	HL
	POP	DE
	POP	BC
	RET

; ---- not yet (the next steps) ----
; VERFY: the body on the tape compared with (1104h), (1102h) bytes.  C: A = 1 different or checksum, 2 BREAK
VERFY:	PUSH	BC
	PUSH	DE
	PUSH	HL
	DI
	LD	DE,MPLAY
	CALL	MOTON
	JR	C,RDEND
	LD	A,1
	LD	(VMODE),A
	LD	HL,(HLOAD)
	LD	BC,(HSIZE)
	LD	D,0FFH		; (a body's mark)
	CALL	RBLKC
	JR	C,RDEND
	CALL	MOTOF
	LD	A,(VDIFF)
	OR	A
	JR	Z,RDOK
	LD	A,1
	SCF
	JR	RDEND

; one pulse to the tape: long (high 940 T, low 1000 T) or short (480 T, 540 T).  A broken
WLONG:	LD	A,03H		; WDATA high
	LD	(PPICW),A
	LD	A,WLH
WLONG1:	DEC	A
	JR	NZ,WLONG1
	LD	A,02H
	LD	(PPICW),A
	LD	A,WLL
WLONG2:	DEC	A
	JR	NZ,WLONG2
	RET
WSHORT:	LD	A,03H
	LD	(PPICW),A
	LD	A,WSH
WSHRT1:	DEC	A
	JR	NZ,WSHRT1
	LD	A,02H
	LD	(PPICW),A
	LD	A,WSL
WSHRT2:	DEC	A
	JR	NZ,WSHRT2
	RET
; A byte: a long, then 8 bits from the top; DE += its 1 bits
WBYTE:	PUSH	BC
	LD	C,A
	CALL	WLONG
	LD	B,8
WBYTE1:	RL	C
	JR	NC,WBYTE2
	INC	DE
	CALL	WLONG
	JR	WBYTE3
WBYTE2:	CALL	WSHORT
WBYTE3:	DJNZ	WBYTE1
	POP	BC
	RET
; BC short pulses
WSHRTS:	CALL	WSHORT
	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,WSHRTS
	RET
; B long pulses / B short pulses
WLONGB:	CALL	WLONG
	DJNZ	WLONGB
	RET
WSHRTB:	CALL	WSHORT
	DJNZ	WSHRTB
	RET
; a block: BC bytes from HL, the checksum (high first), a long
WBLK:	PUSH	HL
	PUSH	BC
	LD	DE,0
	LD	A,B
	OR	C
	JR	Z,WBLK2
WBLK1:	LD	A,(HL)
	CALL	WBYTE
	INC	HL
	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,WBLK1
WBLK2:	LD	H,D
	LD	L,E
	LD	A,H
	CALL	WBYTE
	LD	A,L
	CALL	WBYTE
	CALL	WLONG
	POP	BC
	POP	HL
	RET
; a file's part: (SP) leader length; D the mark's length; BC bytes from HL; written twice with 256 short between.
;   C: BREAK (A = 0)
WPART:	PUSH	DE
	CALL	WSHRTS		; the leader (BC pulses)
	POP	DE
	CALL	BRKEY
	JR	Z,WPARTB
	LD	B,D		; the mark
	CALL	WLONGB
	LD	B,D
	CALL	WSHRTB
	CALL	WLONG
	POP	BC		; (the return address)
	POP	HL		; the size
	POP	DE		; the address
	PUSH	DE
	PUSH	HL
	PUSH	BC
	LD	B,H
	LD	C,L
	EX	DE,HL
	CALL	WBLK
	PUSH	BC
	LD	BC,256
	CALL	WSHRTS
	POP	BC
	CALL	WBLK
	OR	A
	RET
WPARTB:	XOR	A
	SCF
	RET

; WRINF: the header (10F0h, 128 bytes) to the tape.  C: BREAK (A = 0)
WRINF:	PUSH	BC
	PUSH	DE
	PUSH	HL
	DI
	LD	HL,HEADER
	LD	BC,128
	LD	DE,40*256	; D: the mark's length
	PUSH	HL
	PUSH	BC
	LD	BC,22000
	JR	WRFILE
; WRDAT: the body ((1104h), (1102h) bytes) to the tape.  C: BREAK (A = 0)
WRDAT:	PUSH	BC
	PUSH	DE
	PUSH	HL
	DI
	LD	HL,(HLOAD)
	PUSH	HL
	LD	HL,(HSIZE)
	PUSH	HL
	LD	DE,20*256
	LD	BC,11000
WRFILE:	PUSH	BC
	PUSH	DE
	LD	DE,MRECPL
	CALL	MOTON
	POP	DE
	POP	BC
	JR	C,WRFILB
	CALL	WPART
	JR	C,WRFILB
	POP	HL		; (size, address)
	POP	HL
	CALL	MOTOF
	LD	A,1		; NZ, NC (as SP-1002), A = 0
	OR	A
	LD	A,0
	JR	WRFILE1
WRFILB:	POP	HL
	POP	HL
	CALL	MOTOF
	XOR	A
	SCF
WRFILE1:
	POP	HL
	POP	DE
	POP	BC
	RET
; ---- sound: counter 0 (1 MHz) as a rate generator into the speaker, E008h bit 0 its gate ----
; MSTA: sound the count at 11A1h (0: silence)
	IF	MZ700
MSTA:	PUSH	HL		; (the MZ-700's: A = 1 after, 0 when silent)
	ELSE
MSTA:	PUSH	AF
	PUSH	HL
	ENDIF
	LD	HL,(RATIO)
	LD	A,H
	OR	L
	JR	Z,MSTA1
	LD	A,L
	LD	(PIT0),A
	LD	A,H
	LD	(PIT0),A
	LD	A,1
	LD	(SPKG),A
	POP	HL
	IF	MZ700
	RET
MSTA1:	POP	HL
	ELSE
	POP	AF
	RET
MSTA1:	POP	HL
	POP	AF
	ENDIF
; MSTP: silence (the MZ-700's: A = 0, Z)
MSTP:
	IF	MZ700
	LD	A,PITC0		; counter 0 stops counting until a new count
	LD	(PITCW),A
	XOR	A
	LD	(SPKG),A
	RET
	ELSE
	PUSH	AF
	LD	A,PITC0		; counter 0 stops counting until a new count
	LD	(PITCW),A
	XOR	A
	LD	(SPKG),A
	POP	AF
	RET
	ENDIF
; BELL: 880 Hz for about 0.09 s (the MZ-700: 0.058 s, A = 0 and Z after, as MSTP)
BELL:
	IF	MZ700
	ELSE
	PUSH	AF
	ENDIF
	PUSH	BC
	LD	A,BELLN&0FFH	; 880 Hz
	LD	(PIT0),A
	LD	A,BELLN>>8
	LD	(PIT0),A
	LD	A,1
	LD	(SPKG),A
	LD	BC,BELLW	; 26 T a turn
BELL1:	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,BELL1
	CALL	MSTP
	POP	BC
	IF	MZ700
	ELSE
	POP	AF
	ENDIF
	RET
; XTEMP: A = the tempo (1 slow - 7 fast; its low 4 bits)
XTEMP:	PUSH	AF
	PUSH	BC
	AND	0FH
	LD	B,A
	LD	A,8
	SUB	B
	LD	(TEMPW),A
	POP	BC
	POP	AF
	RET
; MELDY: DE = notes to 0Dh (or C8h).  A note: [CFh lower octave | D7h higher] [#] C D E F G A B or R (a rest), then
;   its length 0-9 if given (else the last one).  The length counts TEMPO's changes: LENT[length] x (119Eh).
;   C: SHIFT + BREAK (A = 0)
MELDY:	PUSH	BC
	PUSH	DE
	PUSH	HL
	CALL	BRKEY
	JP	Z,MELDB
	IF	MZ700
MELDT0:	LD	A,(SPKG)	; start on TEMPO's rise
	RRCA
	JR	C,MELDT0
MELDT1:	LD	A,(SPKG)
	RRCA
	JR	NC,MELDT1
	ELSE
	CALL	TEDGE		; start on TEMPO's change
	ENDIF
MELDY1:	CALL	BRKEY
	JP	Z,MELDB
	LD	C,0		; C: bit 0 sharp, bit 1 lower, bit 2 higher
MELDY2:	LD	A,(DE)
	INC	DE
	CP	0DH
	JP	Z,MELDE
	CP	0C8H
	JP	Z,MELDE
	CP	'#'
	JR	NZ,MELDY3
	SET	0,C
	JR	MELDY2
MELDY3:	CP	0CFH
	JR	NZ,MELDY4
	SET	1,C
	JR	MELDY2
MELDY4:	CP	0D7H
	JR	NZ,MELDY5
	SET	2,C
	JR	MELDY2
MELDY5:	CP	'R'
	JR	Z,MELDR
	LD	HL,NOTES	; C D E F G A B -> the place in the scale
	LD	B,7
MELDY6:	CP	(HL)
	JR	Z,MELDY7
	INC	HL
	INC	HL
	DJNZ	MELDY6
	JR	MELDY2		; (not a note: skipped)
MELDY7:	INC	HL
	LD	A,(HL)
	BIT	0,C
	JR	Z,MELDY8
	INC	A
MELDY8:	ADD	A,A
	LD	L,A
	LD	H,0
	PUSH	DE
	LD	DE,SCALE
	ADD	HL,DE
	POP	DE
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A
	BIT	1,C
	JR	Z,MELDY9
	ADD	HL,HL
MELDY9:	BIT	2,C
	JR	Z,MELDYA
	SRL	H
	RR	L
MELDYA:	LD	(RATIO),HL
	LD	A,L
	LD	(PIT0),A
	LD	A,H
	LD	(PIT0),A
	LD	A,1
	LD	(SPKG),A
	JR	MELDYL
MELDR:	CALL	MSTP
MELDYL:	LD	A,(DE)		; a length?
	SUB	'0'
	CP	10
	JR	NC,MELDYW
	LD	(MLEN),A
	INC	DE
MELDYW:	LD	A,(MLEN)	; wait LENT[length] x (119Eh) changes of TEMPO
	LD	L,A
	LD	H,0
	LD	BC,LENT
	ADD	HL,BC
	LD	B,(HL)
	LD	A,(TEMPW)
	LD	C,A
	LD	HL,0
MELDM:	LD	A,L		; HL = B x C
	ADD	A,C
	LD	L,A
	JR	NC,MELDM1
	INC	H
MELDM1:	DJNZ	MELDM
MELDW:	LD	A,H
	OR	L
	JP	Z,MELDY1
	CALL	BRKEY
	JR	Z,MELDB
	CALL	TEDGE
	DEC	HL
	JR	MELDW
MELDE:	CALL	MSTP
	XOR	A
	JR	MELDX
MELDB:	CALL	MSTP
	XOR	A
	SCF
MELDX:	POP	HL
	POP	DE
	POP	BC
	RET
; wait for TEMPO (E008h bit 0) to change
TEDGE:	LD	A,(SPKG)
	AND	1
	LD	B,A
TEDGE1:	LD	A,(SPKG)
	AND	1
	CP	B
	JR	Z,TEDGE1
	RET
NOTES:	DB	'C',0,'D',2,'E',4,'F',5,'G',7,'A',9,'B',11
	IF	MZ700
SCALE:	DW	3420,3228,3048,2876,2716,2564,2420,2284,2156,2032,1920,1812,1712	; at 894.9 kHz (the MZ-700's counts)
	ELSE
SCALE:	DW	3822,3608,3406,3214,3034,2864,2704,2552,2408,2274,2146,2026,1910	; C C# D D# E F F# G G# A A# B B#
	ENDIF
LENT:	DB	2,4,6,8,12,16,24,32,48,64

; ---- the clock: counter 1 divides 31.25 kHz down to seconds, counter 2 counts the seconds of half a day; at 0 its
;      OUT2 interrupts, and the half day turns ----
CLKINT:	PUSH	AF
	LD	A,(AMPM)
	XOR	1
	LD	(AMPM),A
	IF	MZ700
	LD	A,(HALFDAY-1)&0FFH	; counter 2 again (OUT2 low): it takes the count at the next second, so 1 less
	LD	(PIT2),A
	LD	A,(HALFDAY-1)>>8
	ELSE
	LD	A,HALFDAY&0FFH	; counter 2 again (OUT2 low)
	LD	(PIT2),A
	LD	A,HALFDAY>>8
	ENDIF
	LD	(PIT2),A
	POP	AF
	EI
	RET
; A: 0 AM / 1 PM, DE: the seconds
TIMST:	DI
	PUSH	AF
	PUSH	HL
	LD	(AMPM),A
	IF	MZ700
;   (the MZ-700: counter 2 is given the rest + 1, counter 1 a count of 2 lines first: its first pulse makes counter 2
;   take its count and the second counts one, at once; from then on counter 1 counts seconds.  TIMRD then reads the
;   seconds from TIMST's on, and the interrupt comes when the half day is over, as the MZ-700's monitor does)
	LD	A,74H		; counter 1: rate generator
	LD	(PITCW),A
	LD	A,2
	LD	(PIT1),A
	XOR	A
	LD	(PIT1),A
	LD	A,0B0H		; counter 2: counts down the rest of the half day
	LD	(PITCW),A
	LD	HL,HALFDAY+1
	OR	A
	SBC	HL,DE
	LD	A,L
	LD	(PIT2),A
	LD	A,H
	LD	(PIT2),A
TIMST1:	LD	A,80H		; wait for counter 2 to take its count (latch it, read it)
	LD	(PITCW),A
	LD	A,(PIT2)
	CP	L
	LD	A,(PIT2)
	JR	NZ,TIMST1
	CP	H
	JR	NZ,TIMST1
	LD	A,SECDIV&0FFH	; the second: taken at counter 1's next reload
	LD	(PIT1),A
	LD	A,SECDIV>>8
	LD	(PIT1),A
	ELSE
	LD	A,74H		; counter 1: rate generator, 31250
	LD	(PITCW),A
	LD	A,SECDIV&0FFH
	LD	(PIT1),A
	LD	A,SECDIV>>8
	LD	(PIT1),A
	LD	A,0B0H		; counter 2: counts down the rest of the half day
	LD	(PITCW),A
	LD	HL,HALFDAY
	OR	A
	SBC	HL,DE
	LD	A,L
	LD	(PIT2),A
	LD	A,H
	LD	(PIT2),A
	ENDIF
	POP	HL
	POP	AF
	EI
	RET
; -> A: 0 AM / 1 PM, DE: the seconds
TIMRD:	DI
	PUSH	HL
	LD	A,80H		; latch counter 2
	LD	(PITCW),A
	LD	A,(PIT2)
	LD	E,A
	LD	A,(PIT2)
	LD	D,A
	LD	HL,HALFDAY
	IF	MZ700
	OR	E		; (in the second after the half day turned, counter 2 has not taken its count yet and
	JR	NZ,TIMRD1	;   reads 0: that is 0 s)
	LD	L,A
	LD	H,A
TIMRD1:
	ENDIF
	OR	A
	SBC	HL,DE
	EX	DE,HL
	LD	A,(AMPM)
	POP	HL
	EI
	RET

; ---- tables ----
	IF	MZ700
ASCTAB:
	INCLUDE	"ascii700.inc"
DSPTAB:
	INCLUDE	"disp700.inc"
	INCLUDE	"keys700.inc"
	ELSE
ASCTAB:
	INCLUDE	"ascii.inc"
DSPTAB:
	INCLUDE	"disp.inc"
	INCLUDE	"keys.inc"
	ENDIF

	DS	1000H-$,0FFH
	END
