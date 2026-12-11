; TRACETEST.asm (2026-11-30) -- what happens around a G-RAM access on a real MZ-2000, as a timeline of E1h bit 0.
;   Lined up with the top of a frame and then with the end of a wait (one G-RAM read in line 0), each pass runs
;   40 times: [the access] ; IN A,(C) (B = 0: no I/O wait) ; keep the byte.  Shown as 40 digits of E1h bit 0 a pass
;   (1 = blank, 0 = shown).  NONE = no access (a sample every 23 T: the plain timeline), READ = LD A,(DE),
;   WRITE = LD (DE),A (30 T a sample when nothing waits), PUSH = PUSH BC with SP in G-RAM (34 T).
;   It starts by itself (about 2 seconds).
BUF	EQU	7000h			; 256 bytes of results (RAM)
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
	CALL	ENABLE_TEXT_VRAM_ADDR
	CALL	CLS
	LD	HL, HELP
	CALL	SHOWLIST
	CALL	DISABLE_VRAM_ADDR
	LD	A, 1
	OUT	(0F7h), A
	OUT	(0F6h), A
	LD	B, 60
W1S:	PUSH	BC
	CALL	SYNC
	POP	BC
	DJNZ	W1S
	LD	IY, P_NONE
	LD	HL, BUF + 0
	CALL	PASS
	LD	IY, P_READ
	LD	HL, BUF + 64
	CALL	PASS
	LD	IY, P_WRITE
	LD	HL, BUF + 128
	CALL	PASS
	; PUSH: SP in G-RAM during the pass
	LD	IY, P_PUSH
	LD	HL, BUF + 192
	LD	(SAVESP), SP
	CALL	SYNC
	LD	DE, 0C000h + 80 * 100
	LD	BC, 00E1h
	LD	SP, 0C000h + 80 * 150
	LD	A, (DE)			; waits: lined up
	CALL	JPIY_NOSTACK
PUSHBACK:
	LD	SP, (SAVESP)
	; ---- show ----
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	HL, BUF + 0
	LD	D, 6
	CALL	SHOWROW
	LD	HL, BUF + 64
	LD	D, 8
	CALL	SHOWROW
	LD	HL, BUF + 128
	LD	D, 10
	CALL	SHOWROW
	LD	HL, BUF + 192
	LD	D, 12
	CALL	SHOWROW
	LD	D, 14
	LD	E, 0
	CALL	CURSOR
	LD	HL, MSG_DONE
	CALL	PRINT_MSG
	LD	A, (TOCNT)
	OR	A
	JR	Z, HALTL
	LD	D, 15
	LD	E, 0
	CALL	CURSOR
	LD	HL, MSG_TO
	CALL	PRINT_MSG
HALTL:	CALL	DISABLE_VRAM_ADDR
HL2:	JR	HL2

; JPIY_NOSTACK: the PUSH pass may not CALL (SP is in G-RAM): it jumps to the unrolled code, which ends in JP PUSHBACK
JPIY_NOSTACK:
	JP	P_PUSH_ENTRY

; PASS: IY = the unrolled code, HL = where the 40 bytes go
PASS:
	PUSH	HL
	CALL	SYNC
	POP	HL
	LD	DE, 0C000h + 80 * 100
	LD	BC, 00E1h
	LD	A, (DE)			; waits: lined up with the end of a wait
	JP	(IY)			; the unrolled code ends in RET (back to PASS's caller)

; SHOWROW: 40 bytes at HL as bit 0 digits at row D
SHOWROW:
	PUSH	HL
	LD	E, 0
	CALL	CURSOR
	POP	HL
	LD	DE, LINEBUF
	LD	B, 40
SR1:	LD	A, (HL)
	AND	1
	ADD	A, '0'
	LD	(DE), A
	INC	HL
	INC	DE
	DJNZ	SR1
	LD	HL, LINEBUF
	JP	PRINT_MSG

; SYNC: with E8h = 40h, wait for the vertical blank (40 loops of 1) and the first shown line, then E8h = 80h.
;   The loops read E1h with IN A,(C), B = 0 (no I/O wait).  Gives up after 65536 tries (TOCNT + 1)
SYNC:
	LD	A, 40h
	OUT	(0E8h), A
	LD	BC, 00E1h
	LD	IX, 0
SY0:	DEC	IX
	LD	A, IXH
	OR	IXL
	JR	Z, SYTO
	LD	E, 0
SY1:	IN	A, (C)
	RRCA
	JR	NC, SY0
	INC	E
	LD	A, E
	CP	40
	JR	C, SY1
SY2:	IN	A, (C)
	RRCA
	JR	C, SY2
	LD	A, 80h
	OUT	(0E8h), A
	RET
SYTO:	LD	A, (TOCNT)
	INC	A
	LD	(TOCNT), A
	LD	A, 80h
	OUT	(0E8h), A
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

SAVESP:	DW	0
TOCNT:	DB	0
LINEBUF:	DS	40
	DB	0
MSG_DONE:	DB	"DONE. PLEASE TAKE A PHOTO", 0
MSG_TO:	DB	"SYNC TIMEOUT", 0
HELP:
	DB	1, 2, "MZ G-RAM ACCESS TIMELINE (E1H BIT 0)", 0
	DB	2, 2, "STARTS BY ITSELF IN 1 SECOND.", 0
	DB	5, 0, "NONE  (A SAMPLE EVERY 23 T)", 0
	DB	7, 0, "READ  LD A,(DE)", 0
	DB	9, 0, "WRITE LD (DE),A", 0
	DB	11, 0, "PUSH  PUSH BC, SP IN G-RAM", 0
	DB	0FFh

P_NONE:
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	IN	A, (C)
	LD	(HL), A
	INC	L
	RET
P_READ:
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	A, (DE)
	IN	A, (C)
	LD	(HL), A
	INC	L
	RET
P_WRITE:
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	LD	(DE), A
	IN	A, (C)
	LD	(HL), A
	INC	L
	RET
P_PUSH:
P_PUSH_ENTRY:
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	PUSH	BC
	IN	A, (C)
	LD	(HL), A
	INC	L
	JP	PUSHBACK

INCLUDE "INIT2000.asm"
INCLUDE "TEXT.asm"


	END	0000h
