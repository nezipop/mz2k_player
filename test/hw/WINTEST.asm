; WINTEST.asm (2026-11-30; 4th version: E1h counted with the G-RAM window closed) -- where in a line a G-RAM access may go without waiting, to 1 T.
;   LINETEST on a real MZ-2000: every shown line waits, yet PUSH / LD (HL),A into G-RAM is 10-17 % faster than the
;   player's "wait until E1h's blank starts" model.  So the free window may be longer than E1h's blank.
;   Each trial: line up with the top of a frame (E1h), read G-RAM in line 0 (it waits: the CPU is now at the moment R
;   the wait ends), wait exactly N T, then probe:
;     P1  read G-RAM, then count loops until the next E1h 0 -> 1 edge (about 6 = it waited a whole line, less = it did not)
;     P2  the same, writing G-RAM
;     P3  read E1h (bit 0: 1 = blank) at R + N
;   N = 0..239, one trial a frame; shown as 6 rows of 40 digits a probe (row 1 = N 0-39 ... row 6 = N 200-239).
;   It starts by itself 2 seconds after the title, and takes about 13 seconds.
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
	LD	A, 1			; plane 1: drawn on and shown
	OUT	(0F7h), A
	OUT	(0F6h), A
	; ---- the survey: E1h with E8h = 00h, 40h, 80h, C0h ----
	LD	A, 00h
	LD	D, 0
	CALL	SURVEY
	LD	A, 40h
	LD	D, 1
	CALL	SURVEY
	LD	A, 80h
	LD	D, 2
	CALL	SURVEY
	LD	A, 0C0h
	LD	D, 3
	CALL	SURVEY
	LD	A, 'W'
	CALL	MARK
	LD	B, 120			; about 2 seconds (120 frames)
W2S:	CALL	SYNC
	DJNZ	W2S
	LD	A, '1'
	CALL	MARK
	LD	A, 1Ah			; P1: LD A,(DE) / NOP
	LD	HL, BUF1
	CALL	PASS
	LD	A, '2'
	CALL	MARK
	LD	A, 12h			; P2: LD (DE),A / NOP
	LD	HL, BUF2
	CALL	PASS
	LD	A, '3'
	CALL	MARK
	LD	A, 0DBh			; P3: IN A,(0E1h)
	LD	HL, BUF3
	CALL	PASS
	; ---- the results (maps rows 0-20, DONE row 21, the survey rows 22-23) ----
	CALL	ENABLE_TEXT_VRAM_ADDR
	CALL	CLS
	LD	HL, RESLIST
	CALL	SHOWLIST
	CALL	SHOWSURV
	LD	A, (TOCNT)
	OR	A
	JR	Z, NOTO
	LD	D, 21
	LD	E, 30
	CALL	CURSOR
	LD	HL, MSG_TO
	CALL	PRINT_MSG
NOTO:
	LD	HL, BUF1
	LD	D, 1
	CALL	SHOWMAP
	LD	HL, BUF2
	LD	D, 8
	CALL	SHOWMAP
	LD	HL, BUF3
	LD	D, 15
	CALL	SHOWMAP
	CALL	DISABLE_VRAM_ADDR
HALTLOOP:
	JR	HALTLOOP

; PASS: A = the probe's first byte, HL = 240 results
PASS:
	LD	(PROBE), A
	CP	0DBh
	LD	A, 0
	JR	NZ, PS0
	LD	A, 0E1h
PS0:	LD	(PROBE + 1), A
	LD	(BUFP), HL
	XOR	A
	LD	(NVAL), A
TRIAL:
	; the sled entry for N: SLEDS[N & 3] + 60 - (N >> 2)
	LD	A, (NVAL)
	AND	3
	ADD	A, A
	LD	E, A
	LD	D, 0
	LD	HL, SLEDTAB
	ADD	HL, DE
	LD	E, (HL)
	INC	HL
	LD	D, (HL)
	LD	A, (NVAL)
	RRCA
	RRCA
	AND	3Fh
	LD	C, A
	LD	A, 60
	SUB	C
	LD	L, A
	LD	H, 0
	ADD	HL, DE			; HL = the entry
	LD	DE, 0C000h + 80 * 100	; a G-RAM byte
	CALL	SYNC			; the first shown line has started
	; ---- timed ----
	LD	A, (DE)			; waits: now at R
	SCF				; (RET NC in sled 1 is not taken)
	JP	(HL)
DONE:
PROBE:	NOP
	NOP
	; ---- the result: close the G-RAM window first (with E8h = 80h, E1h misses some blanks on a real MZ-2000:
	;      WINTEST 3's survey had 2/3 of the 0 -> 1 changes, and P1 / P2 counted past a blank) ----
	LD	B, A
	LD	A, 40h
	OUT	(0E8h), A
	LD	A, B
	LD	C, A
	LD	A, (PROBE)
	CP	0DBh
	LD	A, C
	JR	Z, P3RES
	LD	C, 0			; count loops until E1h goes 0 -> 1 (gives up at 256: shown as 0)
CL1:	IN	A, (0E1h)
	RRCA
	JR	NC, CL0
	INC	C
	JR	Z, CLX
	JR	CL1
CL0:	IN	A, (0E1h)
	RRCA
	JR	C, CLX
	INC	C
	JR	Z, CLX
	JR	CL0
CLX:	LD	A, C
	JR	STORE
P3RES:	AND	1
STORE:	LD	HL, (BUFP)
	LD	(HL), A
	INC	HL
	LD	(BUFP), HL
	CALL	SHOWPROG
	LD	A, (NVAL)
	INC	A
	LD	(NVAL), A
	CP	240
	JP	C, TRIAL
	RET
; SHOWPROG: on the title screen, row 14: "N xx  TIMEOUTS xx" (the trial just done, the SYNC timeouts so far)
SHOWPROG:
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	D, 14
	LD	E, 2
	CALL	CURSOR
	LD	DE, PROGTXT + 2
	LD	A, (NVAL)
	CALL	HEX2
	LD	DE, PROGTXT + 15
	LD	A, (TOCNT)
	CALL	HEX2
	LD	HL, PROGTXT
	CALL	PRINT_MSG
	LD	A, 40h
	OUT	(0E8h), A
	RET

; SYNC: with E8h = 40h (as E1HTEST read E1h), wait for the vertical blank (E1h bit 0 = 1 for 40 loops), then for the
;   first shown line (bit 0 = 0); then E8h = 80h (the G-RAM window, 40 columns).  After about 65536 tries it gives up
;   (TOCNT + 1) so the test always ends.  Keeps B, DE, HL
SYNC:
	LD	A, 40h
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
	LD	A, 80h
	OUT	(0E8h), A
	RET
SYTO:	LD	A, (TOCNT)
	INC	A
	JR	Z, SYTO2
	LD	(TOCNT), A
SYTO2:	LD	A, 80h
	OUT	(0E8h), A
	RET

; SURVEY: E8h = A; read E1h 4096 times (50 T each) into SBUF, then show at row D:
;   "E8=xx  MAX1 xxxx MAX0 xxxx E01 xxxx" (longest run of bit 0 = 1, of = 0, in reads; 0 -> 1 changes)
SURVEY:
	PUSH	DE
	OUT	(0E8h), A
	LD	(SVE8), A
	LD	HL, SBUF
	LD	BC, 4096
SV1:	IN	A, (0E1h)		; 11
	LD	(HL), A			; 7
	INC	HL			; 6
	DEC	BC			; 6
	LD	A, B			; 4
	OR	C			; 4
	JR	NZ, SV1			; 12
	LD	A, 40h
	OUT	(0E8h), A
	; runs
	LD	HL, 0
	LD	(MAX1), HL
	LD	(MAX0), HL
	LD	(E01), HL
	LD	(RUN), HL
	LD	IX, SBUF
	LD	BC, 4096
	LD	A, (IX + 0)
	AND	1
	LD	(PREV), A
SV2:	LD	A, (IX + 0)
	AND	1
	LD	E, A
	LD	A, (PREV)
	CP	E
	JR	Z, SVSAME
	; changed: close the run of PREV
	LD	HL, (RUN)
	OR	A
	JR	Z, SVC0
	LD	DE, (MAX1)		; PREV = 1
	CALL	MAXHL
	LD	(MAX1), HL
	JR	SVC1
SVC0:	LD	DE, (MAX0)		; PREV = 0 -> now 1: an edge
	CALL	MAXHL
	LD	(MAX0), HL
	LD	HL, (E01)
	INC	HL
	LD	(E01), HL
SVC1:	LD	HL, 0
	LD	(RUN), HL
	LD	A, (IX + 0)
	AND	1
	LD	(PREV), A
SVSAME:	LD	HL, (RUN)
	INC	HL
	LD	(RUN), HL
	INC	IX
	DEC	BC
	LD	A, B
	OR	C
	JR	NZ, SV2
	; keep the 4 values at SURV + 8 * index, and show them on the title screen (rows 8, 9: two a row)
	POP	DE
	PUSH	DE
	LD	A, D
	ADD	A, A
	ADD	A, A
	ADD	A, A
	LD	E, A
	LD	D, 0
	LD	HL, SURV
	ADD	HL, DE
	PUSH	HL
	LD	A, (SVE8)
	LD	(HL), A
	INC	HL
	INC	HL
	LD	DE, (MAX1)
	LD	(HL), E
	INC	HL
	LD	(HL), D
	INC	HL
	LD	DE, (MAX0)
	LD	(HL), E
	INC	HL
	LD	(HL), D
	INC	HL
	LD	DE, (E01)
	LD	(HL), E
	INC	HL
	LD	(HL), D
	CALL	ENABLE_TEXT_VRAM_ADDR
	POP	HL
	POP	DE
	PUSH	DE
	LD	A, 8
	CALL	SVPOS
	CALL	SHOWSV1
	LD	A, 40h
	OUT	(0E8h), A
	POP	DE
	RET
MAXHL:					; HL = max(HL, DE)
	PUSH	HL
	OR	A
	SBC	HL, DE
	POP	HL
	RET	NC
	EX	DE, HL
	RET
; SVPOS: index D (0-3), first row A -> D = row (A + index / 2), E = column (0 or 20)
SVPOS:
	LD	E, 0
	BIT	0, D
	JR	Z, SVP1
	LD	E, 20
SVP1:	SRL	D
	ADD	A, D
	LD	D, A
	RET

; SHOWSURV: the 4 survey entries from SURV at rows 22, 23
SHOWSURV:
	LD	HL, SURV
	LD	B, 0
SS0:	PUSH	BC
	PUSH	HL
	LD	D, B
	LD	A, 22
	CALL	SVPOS
	CALL	SHOWSV1
	POP	HL
	LD	DE, 8
	ADD	HL, DE
	POP	BC
	INC	B
	LD	A, B
	CP	4
	JR	NZ, SS0
	RET
; SHOWSV1: one survey entry (8 bytes at HL) at row D, column E: "xx:MMMM/mmmm/eeee" (E8h: MAX1 / MAX0 / E01)
SHOWSV1:
	PUSH	HL
	CALL	CURSOR
	POP	HL
	LD	DE, SVTXT
	LD	A, (HL)
	CALL	HEX2
	INC	HL
	INC	HL
	LD	DE, SVTXT + 3
	CALL	HEXW
	LD	DE, SVTXT + 8
	CALL	HEXW
	LD	DE, SVTXT + 13
	CALL	HEXW
	LD	HL, SVTXT
	JP	PRINT_MSG
HEXW:					; the word at HL in hex to DE; HL += 2
	INC	HL
	LD	A, (HL)
	CALL	HEX2
	DEC	HL
	LD	A, (HL)
	CALL	HEX2
	INC	HL
	INC	HL
	RET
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
; MARK: show the letter A at row 13, column 2 + (MARKX), on the title screen (the progress)
MARK:
	PUSH	AF
	CALL	ENABLE_TEXT_VRAM_ADDR
	LD	A, (MARKX)
	LD	E, A
	INC	A
	INC	A
	LD	(MARKX), A
	LD	D, 13
	CALL	CURSOR
	POP	AF
	LD	(MARKC), A
	LD	HL, MARKC
	CALL	PRINT_MSG
	LD	A, 40h
	OUT	(0E8h), A
	RET

; the delay sleds: entering sled r at 60 - q NOPs before its end takes 4q + r T more than entering sled 0 at its end
SLEDTAB:	DW	SLED0, SLED1, SLED2, SLED3
SLED0:	DS	60
	NOP			; 4
	JP	DONE
SLED1:	DS	60
	RET	NC		; 5 (carry set: not taken)
	JP	DONE
SLED2:	DS	60
	INC	HL		; 6
	JP	DONE
SLED3:	DS	60
	LD	A, 0		; 7
	JP	DONE

; SHOWMAP: the 240 values at HL as 6 rows of 40 digits, from row D ("+" = 10 or more)
SHOWMAP:
	LD	B, 6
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

BUFP:	DW	0
NVAL:	DB	0
TOCNT:	DB	0
SVE8:	DB	0
PREV:	DB	0
RUN:	DW	0
MAX1:	DW	0
MAX0:	DW	0
E01:	DW	0
MARKX:	DB	2
MARKC:	DB	0, 0
SURV:	DS	32
SVTXT:	DB	"xx:xxxx/xxxx/xxxx", 0
MSG_TO:	DB	"SYNC TIMEOUT", 0
PROGTXT:	DB	"N xx  TIMEOUTS xx", 0
LINEBUF:	DS	40
	DB	0

HELP:
	DB	1, 2, "MZ G-RAM WAIT WINDOW TEST", 0
	DB	3, 2, "STARTS BY ITSELF IN 2 SECONDS", 0
	DB	4, 2, "AND TAKES ABOUT 13 SECONDS.", 0
	DB	6, 2, "PLEASE TAKE A PHOTO OF THE RESULT", 0
	DB	7, 0, "E1H BIT 0 (E8H: MAX1/MAX0/E01):", 0
	DB	12, 0, "PROGRESS (W 1 2 3):", 0
	DB	0FFh
RESLIST:
	DB	0, 0, "P1 READ (N 0-239, 40 A ROW)", 0
	DB	7, 0, "P2 WRITE", 0
	DB	14, 0, "P3 E1H BIT 0", 0
	DB	21, 0, "DONE. PLEASE TAKE A PHOTO", 0
	DB	0FFh

INCLUDE "INIT2000.asm"
INCLUDE "TEXT.asm"

BUF1:	DS	240
BUF2:	DS	240
BUF3:	DS	240
SBUF:	DS	4096

	END	0000h
