; VWAIT700.asm -- how long the MZ-700 makes the CPU wait for the V-RAM (2026-12-11).  Load it at 1200h with the monitor's
;   L and it runs by itself (no key): about 10 s, then five numbers stay on the screen.  Each number counts the turns of
;   a loop over 60 frames (one second), counted by the VBLANK bit (E002h bit 7: 1 while the 200 lines are drawn).  A
;   turn is 8 accesses and a check of E002h.  The player runs the same program (test/vwait700_test.js) and compares.
;   1 RAM   8 x LD (HL),A to 8000h, all the frame (the yardstick: no wait)
;   2 VRAM  8 x LD (HL),A to D7F0h (V-RAM, not shown), all the frame
;   3 VBLK  2 during the vertical blanking only (the turns made between VBLANK's start and its end, summed)
;   4 ROM   8 x LD A,(HL) from the monitor ROM (0000h), all the frame
;   5 VRD   8 x LD A,(HL) from D7F0h (V-RAM read), all the frame
;   6 VB-R  1 during the vertical blanking only (the yardstick for 3)
;   7 ROMF  8 x CALL to a RET in the monitor ROM (the first C9h found in 0000h-0FFFh): does fetching from the ROM wait?
;   8 RAMF  8 x CALL to a RET in the RAM (the yardstick for 7)
;   (V2, 2026-12-11, seiji's MZ-700: 36550 15720 03720 33792 15720 09048 13466 13884)
	ORG	1200h

START:
	DI
	LD	SP, 10F0h
	CALL	CLS
	LD	HL, TITLE
	LD	DE, 0D000h
	CALL	PUTS
	; 1 RAM, all the frame
	LD	HL, 8000h
	CALL	RUNW
	LD	(RES1), DE
	; 2 V-RAM, all the frame
	LD	HL, 0D7F0h
	CALL	RUNW
	LD	(RES2), DE
	; 3 V-RAM, the vertical blanking only
	LD	HL, 0D7F0h
	CALL	RUNVB
	LD	(RES3), DE
	; 4 ROM read, all the frame
	LD	HL, 0000h
	CALL	RUNR
	LD	(RES4), DE
	; 5 V-RAM read, all the frame
	LD	HL, 0D7F0h
	CALL	RUNR
	LD	(RES5), DE
	; 6 RAM, the vertical blanking only
	LD	HL, 8000h
	CALL	RUNVB
	LD	(RES6), DE
	; 7 CALL a RET in the ROM
	LD	HL, 0
	LD	A, 0C9h
	LD	BC, 1000h
	CPIR
	DEC	HL
	LD	(ROMRET), HL
	CALL	RUNC
	LD	(RES7), DE
	; 8 CALL a RET in the RAM
	LD	HL, RAMRET
	CALL	RUNC
	LD	(RES8), DE
	; show them
	LD	HL, L1
	LD	DE, 0D000h + 40 * 3
	CALL	PUTS
	LD	HL, (RES1)
	CALL	PUTNUM
	LD	HL, L2
	LD	DE, 0D000h + 40 * 5
	CALL	PUTS
	LD	HL, (RES2)
	CALL	PUTNUM
	LD	HL, L3
	LD	DE, 0D000h + 40 * 7
	CALL	PUTS
	LD	HL, (RES3)
	CALL	PUTNUM
	LD	HL, L4
	LD	DE, 0D000h + 40 * 9
	CALL	PUTS
	LD	HL, (RES4)
	CALL	PUTNUM
	LD	HL, L5
	LD	DE, 0D000h + 40 * 11
	CALL	PUTS
	LD	HL, (RES5)
	CALL	PUTNUM
	LD	HL, L6
	LD	DE, 0D000h + 40 * 13
	CALL	PUTS
	LD	HL, (RES6)
	CALL	PUTNUM
	LD	HL, L7
	LD	DE, 0D000h + 40 * 15
	CALL	PUTS
	LD	HL, (RES7)
	CALL	PUTNUM
	LD	HL, L8
	LD	DE, 0D000h + 40 * 17
	CALL	PUTS
	LD	HL, (RES8)
	CALL	PUTNUM
	LD	HL, LEND
	LD	DE, 0D000h + 40 * 20
	CALL	PUTS
DONE:
	JR	DONE

; wait until a vertical blanking starts (E002h bit 7: 1 -> 0).  C = 0
SYNC:
	LD	A, (0E002h)
	AND	80h
	JR	Z, SYNC
SYNC2:
	LD	A, (0E002h)
	AND	80h
	JR	NZ, SYNC2
	LD	C, A
	RET

; 8 writes to (HL) a turn, for 60 frames.  DE = the turns
RUNW:
	LD	B, 60
	CALL	SYNC
	LD	DE, 0
W1:	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	INC	DE
	LD	A, (0E002h)
	AND	80h
	XOR	C
	JR	Z, W1			; no change
	XOR	C
	LD	C, A
	JR	NZ, W1			; the lines started
	DJNZ	W1			; a vertical blanking started: a frame done
	RET

; 8 reads of (HL) a turn, for 60 frames.  DE = the turns
RUNR:
	LD	B, 60
	CALL	SYNC
	LD	DE, 0
R1:	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	LD	A, (HL)
	INC	DE
	LD	A, (0E002h)
	AND	80h
	XOR	C
	JR	Z, R1
	XOR	C
	LD	C, A
	JR	NZ, R1
	DJNZ	R1
	RET

; 8 writes to (HL) a turn, during the vertical blanking only, for 60 frames.  DE = the turns
RUNVB:
	LD	B, 60
	LD	DE, 0
V0:	CALL	SYNC
V1:	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	LD	(HL), A
	INC	DE
	LD	A, (0E002h)
	AND	80h
	JR	Z, V1			; still in the vertical blanking
	DJNZ	V0
	RET

; 8 CALLs to HL a turn, for 60 frames (the CALLs' address is written into them).  DE = the turns
RUNC:
	LD	(K1 + 1), HL
	LD	(K2 + 1), HL
	LD	(K3 + 1), HL
	LD	(K4 + 1), HL
	LD	(K5 + 1), HL
	LD	(K6 + 1), HL
	LD	(K7 + 1), HL
	LD	(K8 + 1), HL
	LD	B, 60
	CALL	SYNC
	LD	DE, 0
K1:	CALL	0
K2:	CALL	0
K3:	CALL	0
K4:	CALL	0
K5:	CALL	0
K6:	CALL	0
K7:	CALL	0
K8:	CALL	0
	INC	DE
	LD	A, (0E002h)
	AND	80h
	XOR	C
	JR	Z, K1
	XOR	C
	LD	C, A
	JR	NZ, K1
	DJNZ	K1
	RET
RAMRET:
	RET

; clear the 40 x 25 characters, colours white on blue
CLS:
	LD	HL, 0D000h
	LD	BC, 1000
C1:	LD	(HL), 0
	SET	3, H
	LD	(HL), 71h
	RES	3, H
	INC	HL
	DEC	BC
	LD	A, B
	OR	C
	JR	NZ, C1
	RET

; the text at HL (ASCII: A-Z, 0-9, space, '.', ':', '-', '='; ends with 0) to the V-RAM at DE, as display codes.  DE after it
PUTS:
	LD	A, (HL)
	OR	A
	RET	Z
	CALL	DCODE
	LD	(DE), A
	INC	HL
	INC	DE
	JR	PUTS
; ASCII in A -> display code
DCODE:
	CP	'A'
	JR	C, DC1
	SUB	'A' - 1			; A-Z: 01h-1Ah
	RET
DC1:	CP	'0'
	JR	C, DC2
	CP	'9' + 1
	JR	NC, DC3
	SUB	'0' - 20h		; 0-9: 20h-29h
	RET
DC2:	CP	'.'
	JR	NZ, DC4
	LD	A, 2Eh
	RET
DC4:	CP	'-'
	JR	NZ, DC5
	LD	A, 2Ah
	RET
DC5:	XOR	A			; space and the rest
	RET
DC3:	CP	':'
	JR	NZ, DC6
	LD	A, 4Fh
	RET
DC6:	CP	'='
	JR	NZ, DC5
	LD	A, 2Bh
	RET

; HL in decimal, 5 digits, at DE
PUTNUM:
	LD	BC, -10000
	CALL	DIGIT
	LD	BC, -1000
	CALL	DIGIT
	LD	BC, -100
	CALL	DIGIT
	LD	BC, -10
	CALL	DIGIT
	LD	BC, -1
DIGIT:
	LD	A, 20h - 1
DG1:	INC	A
	ADD	HL, BC
	JR	C, DG1
	SBC	HL, BC
	LD	(DE), A
	INC	DE
	RET

TITLE:	DB	"VWAIT700 V2  MEASURING 8 SECONDS", 0
L1:	DB	"1 RAM  WRITE        ", 0
L2:	DB	"2 VRAM WRITE        ", 0
L3:	DB	"3 VRAM WRITE VBLANK ", 0
L4:	DB	"4 ROM  READ         ", 0
L5:	DB	"5 VRAM READ         ", 0
L6:	DB	"6 RAM  WRITE VBLANK ", 0
L7:	DB	"7 ROM  CALL         ", 0
L8:	DB	"8 RAM  CALL         ", 0
LEND:	DB	"DONE", 0
RES1:	DW	0
RES2:	DW	0
RES3:	DW	0
RES4:	DW	0
RES5:	DW	0
RES6:	DW	0
RES7:	DW	0
RES8:	DW	0
ROMRET:	DW	0
