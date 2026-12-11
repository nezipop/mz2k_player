; KSTEST.asm (2026-11-30) -- why LINETEST seemed not to take the key on a real MZ-2000.  Two suspects, one run:
;   A. Waiting for the top of a frame (E1h bit 0 = 1 for 40 loops, then 0), as LINETEST did with E8h = 80h.
;      For E8h = 00h, 40h, 80h, C0h: 60 waits each.  Shown: "E8=xx  TO nn  WORK xxxx" = how many waits gave up
;      (65536 tries), and the tries used in all (in 256s; in the player 60 waits take 3Bh-3Ch, no give-ups).
;   B. The key: after A, it shows forever what LINETEST's GET_KEY returns ("KEY xx", 00 = no key for it) and the 12
;      key rows as read from EAh ("ROWS" in hex, FF = nothing down; a key down clears its bit).
;   It starts by itself; nothing to press for A.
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
	; ---- A ----
	LD	A, 00h
	LD	D, 5
	CALL	TRYSYNC
	LD	A, 40h
	LD	D, 6
	CALL	TRYSYNC
	LD	A, 80h
	LD	D, 7
	CALL	TRYSYNC
	LD	A, 0C0h
	LD	D, 8
	CALL	TRYSYNC
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	D, 10
	LD	E, 0
	CALL	CURSOR
	LD	HL, MSG_B
	CALL	PRINT_MSG
	CALL	DISABLE_VRAM_ADDR
	; ---- B: forever ----
KLOOP:
	CALL	GET_KEY
	LD	(KEYV), A
	; the raw rows (E8h bit 4 = 1, row 0-11)
	LD	HL, ROWS
	LD	E, 0
KR1:	IN	A, (0E8h)
	AND	11100000b
	OR	00010000b
	OR	E
	OUT	(0E8h), A
	IN	A, (0EAh)
	LD	(HL), A
	INC	HL
	INC	E
	LD	A, E
	CP	12
	JR	NZ, KR1
	; show
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	D, 12
	LD	E, 2
	CALL	CURSOR
	LD	DE, KEYTXT + 4
	LD	A, (KEYV)
	CALL	HEX2
	LD	HL, KEYTXT
	CALL	PRINT_MSG
	LD	D, 14
	LD	E, 2
	CALL	CURSOR
	LD	HL, ROWS
	LD	DE, ROWTXT
	LD	B, 12
KS1:	LD	A, (HL)
	INC	HL
	CALL	HEX2
	DJNZ	KS1
	LD	HL, ROWTXT
	CALL	PRINT_MSG
	CALL	DISABLE_VRAM_ADDR
	JR	KLOOP

; TRYSYNC: E8h = A while waiting; 60 waits; show the result at row D
TRYSYNC:
	LD	(SE8), A
	PUSH	DE
	LD	HL, 0
	LD	(WORK), HL
	XOR	A
	LD	(TOS), A
	LD	B, 60
TS1:	CALL	SYNC
	DJNZ	TS1
	CALL	ENABLE_TEXT_VRAM_ADDR
	POP	DE
	LD	E, 2
	CALL	CURSOR
	LD	DE, SYTXT + 3
	LD	A, (SE8)
	CALL	HEX2
	LD	DE, SYTXT + 10
	LD	A, (TOS)
	CALL	HEX2
	LD	DE, SYTXT + 19
	LD	A, (WORK + 1)
	CALL	HEX2
	LD	A, (WORK)
	CALL	HEX2
	LD	HL, SYTXT
	CALL	PRINT_MSG
	CALL	DISABLE_VRAM_ADDR
	RET

; SYNC: the same wait as LINETEST / WINTEST (40 loops of 1, then a 0), with E8h = (SE8), giving up after 65536 tries.
;   WORK += tries / 256 (roughly: the high byte of the tries used), TOS + 1 when it gives up.  Keeps B
SYNC:
	LD	A, (SE8)
	OUT	(0E8h), A
	LD	IX, 0
SY0:	DEC	IX
	LD	A, IXH
	OR	IXL
	JR	Z, SYTO
	LD	C, 0
SY1:	IN	A, (0E1h)
	RRCA
	JR	NC, SY0
	INC	C
	LD	A, C
	CP	40
	JR	C, SY1
SY2:	IN	A, (0E1h)
	RRCA
	JR	C, SY2
	JR	SYCNT
SYTO:	LD	A, (TOS)
	INC	A
	LD	(TOS), A
SYCNT:	PUSH	IX			; tries used = 65536 - IX (IX = 0 after giving up)
	POP	DE
	XOR	A
	SUB	E
	LD	E, A
	LD	A, 0
	SBC	A, D
	LD	D, A
	LD	HL, (WORK)
	LD	E, D
	LD	D, 0
	ADD	HL, DE
	LD	(WORK), HL
	RET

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

SE8:	DB	0
TOS:	DB	0
WORK:	DW	0
KEYV:	DB	0
ROWS:	DS	12
SYTXT:	DB	"E8=xx  TO xx  WORK xxxx", 0
KEYTXT:	DB	"KEY xx", 0
ROWTXT:	DS	24
	DB	0
MSG_B:	DB	"B: PRESS KEYS (SPACE, CR, A ...)", 0

HELP:
	DB	1, 2, "MZ KEY / FRAME WAIT TEST", 0
	DB	2, 2, "STARTS BY ITSELF. TAKES ABOUT 5 SEC.", 0
	DB	4, 0, "A: WAIT FOR THE TOP OF A FRAME, 60 X", 0
	DB	13, 2, "ROWS 0-11 (FF = NO KEY):", 0
	DB	17, 0, "PLEASE TAKE A PHOTO WITH SPACE DOWN", 0
	DB	0FFh

INCLUDE "INIT2000.asm"
INCLUDE "TEXT.asm"
INCLUDE "KEYBOARD.asm"

	END	0000h
