; LINETEST.asm (2026-11-30) -- two things about V-RAM waits, on one disk:
;   A. Which of the 200 shown lines make a G-RAM access wait.  Lined up with the start of the shown lines (E1h bit 0:
;      a long 1 = the vertical blank, then the first 0), a loop reads (or writes) G-RAM and reads E1h while the line is
;      shown, and counts the loops until the blank (in the blank it only reads E1h, until the next line is shown).
;      A line that waits gives 1 (the first access waits for the blank), a line that does not about 4.  Three frames: read, read again (to see that it repeats), write.  Shown as one digit a
;      line, 40 lines a row, 5 rows a frame (row 1 = lines 0-39 ... row 5 = lines 160-199); "+" = 10 or more.
;   B. How fast PUSH is with SP in G-RAM (XEVIOUS draws with PUSH), against SP in RAM, and against LD (HL),A / INC L.
;      Each case counts its body over 16 E5h ticks, as VRAMTEST does.
;        5 PUSH x16, RAM   6 PUSH x16, G-RAM   7 LD (HL),A:INC L x16, RAM   8 the same, G-RAM
	ORG	0000h
	NOP
	JR	START
	DS	5
	DS	8 * 7

START:
	DI
	LD	SP, 0C000h
	CALL	INIT2000
	LD	A, 40
	CALL	WIDTH
	CALL	INIT_KEY
	CALL	ENABLE_TEXT_VRAM_ADDR
	CALL	CLS
	LD	HL, HELP
	CALL	SHOWLIST
	CALL	DISABLE_VRAM_ADDR
	LD	A, 24h			; the clock: ch0 /4 ... ch1 mode 2, count 5 (as VRAMTEST)
	OUT	(0E7h), A
	LD	A, 4
	OUT	(0E4h), A
	LD	A, 54h
	OUT	(0E7h), A
	LD	A, 5
	OUT	(0E5h), A
	LD	A, 1			; plane 1 (blue): drawn on and shown
	OUT	(0F7h), A
	OUT	(0F6h), A
WAITKEY:
	CALL	GET_KEY
	OR	A
	JR	Z, WAITKEY
RELEASE:
	CALL	GET_KEY
	OR	A
	JR	NZ, RELEASE
	LD	A, 80h			; the G-RAM window, 40 columns
	OUT	(0E8h), A
	; ---- A: the lines ----
	LD	HL, BUFA
	LD	IX, LREAD
	CALL	LINES
	LD	HL, BUFB
	LD	IX, LREAD
	CALL	LINES
	LD	HL, BUFC
	LD	IX, LWRITE
	CALL	LINES
	; ---- B: PUSH ----
	LD	IX, PRAM
	CALL	MEASURE
	LD	(RES5), IY
	LD	IX, PGRAM
	CALL	MEASURE
	LD	(RES6), IY
	LD	IX, WRAM
	CALL	MEASURE
	LD	(RES7), IY
	LD	IX, WGRAM
	CALL	MEASURE
	LD	(RES8), IY
	; ---- the results ----
	XOR	A
	OUT	(0E8h), A
	LD	A, 40
	CALL	WIDTH
	CALL	ENABLE_TEXT_VRAM_ADDR
	CALL	CLS
	LD	HL, RESLIST
	CALL	SHOWLIST
	LD	HL, BUFA
	LD	D, 2
	CALL	SHOWMAP
	LD	HL, BUFB
	LD	D, 8
	CALL	SHOWMAP
	LD	HL, BUFC
	LD	D, 14
	CALL	SHOWMAP
	LD	HL, (RES5)
	LD	D, 20
	LD	E, 7
	CALL	SHOWHL
	LD	HL, (RES6)
	LD	D, 20
	LD	E, 27
	CALL	SHOWHL
	LD	HL, (RES7)
	LD	D, 21
	LD	E, 7
	CALL	SHOWHL
	LD	HL, (RES8)
	LD	D, 21
	LD	E, 27
	CALL	SHOWHL
	CALL	DISABLE_VRAM_ADDR
HALTLOOP:
	JR	HALTLOOP

; LINES: count the loops in each of the 200 shown lines into HL..HL+199.  IX = LREAD or LWRITE (jumped to, not called)
LINES:
	LD	(BUFP), HL
	LD	DE, 0C000h + 80 * 100	; a G-RAM byte
SY0:	LD	C, 0
SY1:	IN	A, (0E1h)		; wait for the vertical blank: bit 0 = 1 for 40 loops (about 2000 T; a line is 239 T)
	RRCA
	JR	NC, SY0
	INC	C
	LD	A, C
	CP	40
	JR	C, SY1
SY2:	IN	A, (0E1h)		; then for the first shown line
	RRCA
	JR	C, SY2
	LD	HL, (BUFP)
	LD	B, 200
	LD	C, 0
	JP	(IX)
LREAD:					; in the shown part of a line: read, until the blank
	LD	A, (DE)
	INC	C
	IN	A, (0E1h)
	RRCA
	JR	NC, LREAD
	LD	(HL), C			; a blank started: the line's count
	INC	HL
	LD	C, 0
	DEC	B
	RET	Z
LREAD2:					; in the blank: only E1h (a G-RAM access here would wait into the next blank), until the line is shown
	IN	A, (0E1h)
	RRCA
	JR	C, LREAD2
	JR	LREAD
LWRITE:					; the same, writing
	LD	(DE), A
	INC	C
	IN	A, (0E1h)
	RRCA
	JR	NC, LWRITE
	LD	(HL), C
	INC	HL
	LD	C, 0
	DEC	B
	RET	Z
LWRITE2:
	IN	A, (0E1h)
	RRCA
	JR	C, LWRITE2
	JR	LWRITE

; MEASURE: run the body at IX again and again for 16 ticks; IY = how many times
MEASURE:
	LD	IY, 0
	CALL	RD			; wait until a tick starts
	LD	D, A
M0:	CALL	RD
	CP	D
	JR	Z, M0
	LD	D, A
	LD	E, 16
MLOOP:
	PUSH	DE
	CALL	CALLIX
	POP	DE
	INC	IY
	LD	A, 40h			; latch ch1, read
	OUT	(0E7h), A
	IN	A, (0E5h)
	CP	D
	JP	Z, MLOOP
	LD	D, A
	DEC	E
	JP	NZ, MLOOP
	RET
CALLIX:	JP	(IX)
RD:
	LD	A, 40h
	OUT	(0E7h), A
	IN	A, (0E5h)
	RET

PRAM:
	LD	(SAVESP), SP
	LD	SP, 0A100h
	JR	P16
PGRAM:
	LD	(SAVESP), SP
	LD	SP, 0C000h + 80 * 150
P16:
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	PUSH	HL
	LD	SP, (SAVESP)
	RET
WRAM:
	LD	HL, 0A000h
	JR	W16
WGRAM:
	LD	HL, 0C000h + 80 * 160
W16:
	XOR	A
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	LD	(HL), A
	INC	L
	RET

; SHOWMAP: the 200 counts at HL as 5 rows of 40 digits, from row D
SHOWMAP:
	LD	B, 5
SM0:	PUSH	BC
	PUSH	DE
	PUSH	HL
	LD	E, 0
	CALL	CURSOR
	POP	HL
	LD	DE, LINEBUF
	LD	B, 40
SM1:	LD	A, (HL)
	INC	HL
	CP	10
	JR	C, SM2
	LD	A, '+' - '0'
SM2:	ADD	A, '0'
	LD	(DE), A
	INC	DE
	DJNZ	SM1
	PUSH	HL
	LD	HL, LINEBUF
	CALL	PRINT_MSG
	POP	HL
	POP	DE
	POP	BC
	INC	D
	DJNZ	SM0
	RET

SHOWHL:					; HL in hex at row D, column E
	PUSH	HL
	CALL	CURSOR
	POP	HL
	LD	DE, HEXBUF
	LD	A, H
	CALL	HEX2
	LD	A, L
	CALL	HEX2
	LD	HL, HEXBUF
	JP	PRINT_MSG
SHOWLIST:
	LD	A, (HL)
	CP	0FFh
	RET	Z
	LD	D, A
	INC	HL
	LD	E, (HL)
	INC	HL
	PUSH	HL
	CALL	CURSOR
	POP	HL
	PUSH	HL
	CALL	PRINT_MSG
	POP	HL
SL1:	LD	A, (HL)
	INC	HL
	OR	A
	JR	NZ, SL1
	JR	SHOWLIST
HEX2:
	PUSH	AF
	RRCA
	RRCA
	RRCA
	RRCA
	CALL	HEX1
	POP	AF
HEX1:
	AND	0Fh
	ADD	A, '0'
	CP	'9' + 1
	JR	C, HEX1_OK
	ADD	A, 7
HEX1_OK:
	LD	(DE), A
	INC	DE
	RET

BUFP:	DW	0
SAVESP:	DW	0
RES5:	DW	0
RES6:	DW	0
RES7:	DW	0
RES8:	DW	0
HEXBUF:	DB	"0000", 0
LINEBUF:	DS	40
	DB	0

HELP:
	DB	1, 2, "MZ V-RAM WAIT TEST (LINES AND PUSH)", 0
	DB	3, 2, "A: LOOPS IN EACH OF THE 200 LINES", 0
	DB	4, 2, "   (G-RAM READ, READ, WRITE)", 0
	DB	5, 2, "B: PUSH / LD (HL),A, RAM AND G-RAM", 0
	DB	6, 2, "1 = THE LINE WAITS, 4-5 = IT DOES NOT", 0
	DB	8, 2, "PRESS ANY KEY TO START (1 SECOND)", 0
	DB	10, 2, "PLEASE TAKE A PHOTO OF THE RESULT", 0
	DB	0FFh
RESLIST:
	DB	1, 0, "A1 READ (LINES 0-199, 40 A ROW)", 0
	DB	7, 0, "A2 READ AGAIN", 0
	DB	13, 0, "A3 WRITE", 0
	DB	19, 0, "B  PUSHX16 / LD(HL),A:INC L X16", 0
	DB	20, 0, "5 RAM", 0
	DB	20, 20, "6 G-RAM", 0
	DB	21, 0, "7 RAM", 0
	DB	21, 20, "8 G-RAM", 0
	DB	23, 0, "DONE. PLEASE TAKE A PHOTO", 0
	DB	0FFh

INCLUDE "INIT2000.asm"
INCLUDE "TEXT.asm"
INCLUDE "KEYBOARD.asm"

BUFA:	DS	200
BUFB:	DS	200
BUFC:	DS	200

	END	0000h
