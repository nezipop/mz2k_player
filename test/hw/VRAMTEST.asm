; VRAMTEST.asm -- how fast G-RAM -> G-RAM copies are, in 40 and 80 columns (the copy XEVIOUS's scroll uses:
;   LDDR of 45 bytes from G-RAM to G-RAM).  Each case counts the copies done over 16 E5h ticks.
;   1 = RAM -> RAM (no V-RAM, the yardstick)   2 = G-RAM -> G-RAM, 40 columns   3 = the same, 80 columns
;   4 = G-RAM -> G-RAM, 80 columns, while the graphics are not shown (F6h = 0)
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
	LD	A, 24h			; the clock: ch0 /4 ... ch1 mode 2, count 5
	OUT	(0E7h), A
	LD	A, 4
	OUT	(0E4h), A
	LD	A, 54h
	OUT	(0E7h), A
	LD	A, 5
	OUT	(0E5h), A
	LD	A, 1			; draw with plane 1 (blue), show it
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
	; 1: RAM -> RAM
	XOR	A
	OUT	(0E8h), A
	LD	HL, 0A000h
	LD	DE, 0A800h
	CALL	MEASURE
	LD	(RES1), IY
	; 2: G-RAM -> G-RAM, 40 columns
	LD	A, 80h
	OUT	(0E8h), A
	LD	HL, 0C000h + 80 * 120
	LD	DE, 0C000h + 80 * 130
	CALL	MEASURE
	LD	(RES2), IY
	; 3: the same, 80 columns
	LD	A, 0A0h
	OUT	(0E8h), A
	LD	HL, 0C000h + 80 * 120
	LD	DE, 0C000h + 80 * 130
	CALL	MEASURE
	LD	(RES3), IY
	; 4: 80 columns, graphics not shown
	XOR	A
	OUT	(0F6h), A
	LD	A, 0A0h
	OUT	(0E8h), A
	LD	HL, 0C000h + 80 * 120
	LD	DE, 0C000h + 80 * 130
	CALL	MEASURE
	LD	(RES4), IY
	LD	A, 1
	OUT	(0F6h), A
	; show the results (40 columns)
	XOR	A
	OUT	(0E8h), A
	LD	A, 40
	CALL	WIDTH
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	HL, (RES1)
	LD	D, 12
	CALL	SHOWHL
	LD	HL, (RES2)
	LD	D, 13
	CALL	SHOWHL
	LD	HL, (RES3)
	LD	D, 14
	CALL	SHOWHL
	LD	HL, (RES4)
	LD	D, 15
	CALL	SHOWHL
	LD	D, 17
	LD	E, 2
	CALL	CURSOR
	LD	HL, MSG_DONE
	CALL	PRINT_MSG
	CALL	DISABLE_VRAM_ADDR
HALTLOOP:
	JR	HALTLOOP

; MEASURE: copies 45 bytes (LDDR) from HL..HL-44 to DE..DE-44 again and again for 16 ticks; IY = the copies
MEASURE:
	LD	(SRC), HL
	LD	(DST), DE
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
	LD	HL, (SRC)
	LD	DE, (DST)
	LD	BC, 45
	LDDR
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
RD:
	LD	A, 40h
	OUT	(0E7h), A
	IN	A, (0E5h)
	RET

SHOWHL:					; HL in hex at row D, column 20
	PUSH	HL
	LD	E, 20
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

SRC:	DW	0
DST:	DW	0
RES1:	DW	0
RES2:	DW	0
RES3:	DW	0
RES4:	DW	0
HEXBUF:	DB	"0000", 0
MSG_DONE:	DB	"DONE. WRITE DOWN THE 4 NUMBERS", 0

HELP:
	DB	1, 2, "MZ G-RAM COPY SPEED TEST", 0
	DB	3, 2, "LDDR 45 BYTES, COUNTED OVER 16 TICKS:", 0
	DB	4, 2, "1 RAM->RAM  2 G->G 40COL", 0
	DB	5, 2, "3 G->G 80COL  4 G->G 80COL F6=0", 0
	DB	7, 2, "PRESS ANY KEY TO START (2 SECONDS)", 0
	DB	12, 2, "1 RAM->RAM", 0
	DB	13, 2, "2 G->G 40COL", 0
	DB	14, 2, "3 G->G 80COL", 0
	DB	15, 2, "4 80COL F6=0", 0
	DB	0FFh

INCLUDE "INIT2000.asm"
INCLUDE "TEXT.asm"
INCLUDE "KEYBOARD.asm"

	END	0000h
