; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; safe.asm -- PAGE/P, and the entries for machine code whose stack is under the V-RAM window (moved up here: 0000h-0FFFh is full)
; PAGE/P n: ESC 12h n (0: nothing)
STPAGE:
	CALL	BYTEARG
	OR	A
	RET	Z
	PUSH	AF
	LD	A,1BH
	CALL	LOUT
	LD	A,12H
	CALL	LOUT
	POP	AF
	JP	LOUT

; Machine code with its stack under the V-RAM window (D000h-: GOLGO 13 keeps SP = DEFFh) may call the entries that open the window:
;   the window must not be open while the stack is under it (PUSH / POP / RET would read and write V-RAM), so these entries run on a stack
;   of their own (1106h-1140h; the work: 1100h-1105h).  Every register comes back as the routine leaves it
	IF	MZ80B
	ELSE
SPSV	EQU	1100H		; 2: the caller's SP (at its return address)
HLSV	EQU	1102H		; 2
AFSV	EQU	1104H		; 2
SAFES	EQU	1140H
; CALL SAFE / DW routine: the routine (HL, AF as they were) on the private stack, back to the caller of the entry
SAFE:	LD	(HLSV),HL
	PUSH	AF
	POP	HL
	LD	(AFSV),HL
	POP	HL		; the DW's address
	LD	(SPSV),SP
	LD	SP,SAFES
	CALL	SYNCSC
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; the routine
	PUSH	HL
	LD	HL,SAFER
	EX	(SP),HL
	PUSH	HL		; the routine on top of SAFER
	LD	HL,(AFSV)
	PUSH	HL
	POP	AF
	LD	HL,(HLSV)
	RET			; into the routine
SAFER:	LD	SP,(SPSV)
	RET
; (000Bh, 000Ch) are MZ-1Z001's scrolling area (first and last row, 1-25): machine code POKEs them (GOLGO 13: 000Bh = 14 before CLS 0CEEh).
;   They are two entries of the GRPH key table here (80h, 89h: not rows): a row there was POKEd, so it goes into SCTOP / SCBOT and the table is whole again
SYNCSC:	LD	A,(000BH)
	DEC	A
	CP	25
	JR	NC,SYNCS1
	LD	(SCTOP),A
	LD	A,80H
	LD	(000BH),A
SYNCS1:	LD	A,(000CH)
	DEC	A
	CP	25
	RET	NC
	LD	(SCBOT),A
	LD	A,89H
	LD	(000CH),A
	RET
; 08B5h: A = a character code (as it is: not a control code) at the cursor, the cursor on; A = 1 on return
RAWC:	CALL	RAWCH1
	LD	A,1
	RET
RAWCH1:	PUSH	HL
	PUSH	DE
	PUSH	BC
	PUSH	AF
	JP	PRCHR
; the entries (2kbasic.asm's slots jump here)
SGETL:	CALL	SAFE
	DW	GETL
SMSG:	CALL	SAFE
	DW	MSG
SPRNT:	CALL	SAFE
	DW	PRNT
SRAW:	CALL	SAFE
	DW	RAWC
SLETNL:	CALL	SAFE
	DW	LETNL
SCLS:	CALL	SAFE
	DW	CLS
	ENDIF
