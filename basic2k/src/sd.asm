; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; sd.asm -- 2K BASIC SD / 2K COLOR BASIC SD: the SD card (the MZ-2000_SD board, yanataka60) in place of the cassette.
;   Our own code, written from the board's protocol (basic2k/SD_NOTES.md: what was seen of MZ-1Z001SD and the EXT-ROM from
;   outside); none of Sharp's code is used.  Included by tape.asm when SD = 1: TRBLK (the header / the body), TWHDR, TWBODY, TPLAY.
;   8255 at A0h-A3h: A = out (4 bits at a time), B = in, C bit 7 = the board's answer, bit 2 = our strobe (A3h 05h / 04h).
;   Commands: 91h write the header (128 bytes), 92h write the body (size, bytes), 93h read the header (the name, 32 bytes + CR),
;   94h read the body, 83h list the files.  Status 00h = fine; F0h / F1h / F3h / F4h = the messages below.
;   LOAD / MON's L / 028Eh ask "DOS FILE:" (the file's name on the card; "*FDL" or "*FDL x" lists them: 20 a page) and
;   an error is shown, then the BREAK way out (TBRK).  BREAK also gets out of every wait (no board: LOAD does not hang).

SDA	EQU	0A0H
SDB	EQU	0A1H
SDC	EQU	0A2H
SDCW	EQU	0A3H

TPLAY:	RET			; (no deck)
; MON's L: any file (the name is asked for by "DOS FILE:")
MNAMEL:	LD	A,0DH
	LD	(TNAME),A
	RET

; the 8255: A out, B in, C bits 7-4 in / 3-0 out; the outputs low
SDINI:	LD	A,8AH
	OUT	(SDCW),A
	XOR	A
	OUT	(SDA),A
	OUT	(SDC),A
	RET

; wait for the board's answer high / low (BREAK: out)
SDHI:	CALL	BRKEY
	JP	Z,TBRK
	IN	A,(SDC)
	ADD	A,A
	JR	NC,SDHI
	RET
SDLO:	CALL	BRKEY
	JP	Z,TBRK
	IN	A,(SDC)
	ADD	A,A
	JR	C,SDLO
	RET

; a byte A to the board, the top 4 bits first
SDSND:	PUSH	AF
	RRA
	RRA
	RRA
	RRA
	CALL	SDNIB
	POP	AF
SDNIB:	AND	0FH
	OUT	(SDA),A
	LD	A,5
	OUT	(SDCW),A
	CALL	SDHI
	LD	A,4
	OUT	(SDCW),A
	JR	SDLO

; a byte from the board -> A
SDRCV:	CALL	SDHI
	IN	A,(SDB)
	PUSH	AF
	LD	A,5
	OUT	(SDCW),A
	CALL	SDLO
	LD	A,4
	OUT	(SDCW),A
	POP	AF
	RET

; the command A, then the board's status -> A
SDCMD:	CALL	SDSND
	JR	SDRCV

; the status of the board -> NZ: the error (SDERR)
SDSTA:	CALL	SDRCV
SDCHK:	AND	A
	RET	Z
; the message for the status A, then out as a BREAK
SDERR:	LD	DE,MSDF0
	CP	0F0H
	JR	Z,SDER9
	LD	DE,MSDF1
	CP	0F1H
	JR	Z,SDER9
	LD	DE,MSDF3
	CP	0F3H
	JR	Z,SDER9
	LD	DE,MSDF4
	CP	0F4H
	JR	Z,SDER9
	PUSH	AF
	CALL	MONNL
	POP	AF
	CALL	MPRA
	LD	DE,MSDE
	JR	SDER8
SDER9:	CALL	MONNL
SDER8:	CALL	MSG
	CALL	LETNL
	JP	TBRK

; the command A and its status, an error: out
SDCM2:	CALL	SDCMD
	AND	A
	RET	Z
	JR	SDERR

; ---- TRBLK: A = 36 the next header -> HL (128 bytes); else the body: DE bytes -> HL ----
TRBLK:	CP	36
	JR	Z,SDRHD
SDBODY:	LD	A,(TMODE)	; V: nothing to compare with
	OR	A
	RET	NZ
	PUSH	HL
	PUSH	DE
	LD	A,94H
	CALL	SDCM2
	CALL	SDSTA
	CALL	SDSTA
	POP	BC
	LD	A,C
	CALL	SDSND
	LD	A,B
	CALL	SDSND
	POP	HL
SDBO1:	CALL	SDRCV
	LD	(HL),A
	INC	HL
	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,SDBO1
	CALL	SDSTA
	RET			; (NC)

; the header: "DOS FILE:" and a name, 93h
SDRHD:	PUSH	HL
	CALL	SDINI
SDRH1:	CALL	MONNL
	LD	DE,MDOSF
	CALL	MSG
	LD	A,(GETLN)
	PUSH	AF
	LD	A,27H
	LD	(GETLN),A
	LD	DE,BUFER	; (the monitor's line buffer: the BASIC's line typed stays)
	CALL	GETL
	POP	AF
	LD	(GETLN),A
	LD	A,(DE)
	CP	0BH
	JP	Z,TBRK
	LD	HL,BUFER+9
SDRH2:	LD	A,(HL)
	CP	20H
	JR	NZ,SDRH3
	INC	HL
	JR	SDRH2
SDRH3:	CP	'*'
	JR	NZ,SDRH5
	INC	HL		; *FDL [x]: the list
	LD	DE,MFDL
	LD	B,3
SDRH4:	LD	A,(DE)
	CP	(HL)
	JR	NZ,SDRH1	; something else with a *: asked again
	INC	HL
	INC	DE
	DJNZ	SDRH4
	CALL	SDDIR
	CALL	SDCHK
	JR	SDRH1
SDRH5:	LD	A,93H
	CALL	SDCM2
	LD	B,32		; the name: 32 bytes (CR: the rest CR) and a CR
SDRH6:	LD	A,(HL)
	CP	0DH
	JR	Z,SDRH7
	INC	HL
SDRH7:	CALL	SDSND
	DJNZ	SDRH6
	LD	A,0DH
	CALL	SDSND
	CALL	SDSTA
	CALL	SDSTA
	POP	HL
	LD	B,128
SDRH8:	CALL	SDRCV
	LD	(HL),A
	INC	HL
	DJNZ	SDRH8
	CALL	SDSTA
	RET			; (NC)

; ---- *FDL: the list (HL = after "FDL": the first letters of the names).  Returns the board's last status in A ----
SDDIR:	LD	A,83H
	CALL	SDCM2
	LD	B,21H
SDDI1:	LD	A,(HL)
	CP	0DH
	JR	NZ,SDDI2
	XOR	A
SDDI2:	CALL	SDSND
	INC	HL
	DJNZ	SDDI1
SDDL1:	LD	HL,MDOSF	; a line is "DOS FILE:" and the name (a RETURN on it loads it)
	LD	DE,BUFER
	LD	BC,9
	LDIR
SDDL2:	CALL	SDRCV
	AND	A
	JR	Z,SDDL3
	CP	0FFH
	JR	Z,SDDL4
	CP	0FEH
	JR	Z,SDDL5
	LD	(DE),A
	INC	DE
	JR	SDDL2
SDDL3:	LD	A,0DH
	LD	(DE),A
	LD	DE,BUFER
	CALL	MSG
	CALL	LETNL
	JR	SDDL1
SDDL4:	JP	SDRCV		; the end: the status
SDDL5:	PUSH	DE		; a page: NEXT:ANY BACK:B BREAK: (cursor up) OR SHIFT+BREAK
	LD	DE,MKEY1
	CALL	MSG
	LD	A,82H
	CALL	PRNT
	LD	DE,MKEY2
	CALL	MSG
	CALL	LETNL
SDDL6:	CALL	BRKEY
	JR	Z,SDDL7
	CALL	GETKY
	AND	A
	JR	Z,SDDL6
	CP	0BH
	JR	Z,SDDL7
	CP	2
	JR	Z,SDDL9
	CP	'B'
	JR	Z,SDDL8
	XOR	A
	JR	SDDL8
SDDL9:	LD	A,2		; the cursor 2 rows up
	CALL	PRNT
	LD	A,2
	CALL	PRNT
SDDL7:	LD	A,0FFH
SDDL8:	CALL	SDSND
	CALL	LETNL
	POP	DE
	JR	SDDL2

; ---- SAVE: the header in THDR (128 bytes): 91h, "WRITING name" ----
TWHDR:	CALL	SDINI
	LD	A,91H
	CALL	SDCM2
	LD	DE,MWRITE
	CALL	TMSGU
	LD	HL,THDR
	LD	B,128
TWHD1:	LD	A,(HL)
	CALL	SDSND
	INC	HL
	DJNZ	TWHD1
	JP	SDSTA
; the body: HL = data, DE = length: 92h
TWBODY:	PUSH	HL
	PUSH	DE
	LD	A,92H
	CALL	SDCM2
	POP	BC
	LD	A,C
	CALL	SDSND
	LD	A,B
	CALL	SDSND
	CALL	SDSTA
	POP	HL
TWBO1:	LD	A,(HL)
	CALL	SDSND
	INC	HL
	DEC	BC
	LD	A,B
	OR	C
	JR	NZ,TWBO1
	RET

MDOSF:	DB	"DOS FILE:",0DH
MFDL:	DB	"FDL"
MKEY1:	DB	"NEXT:ANY BACK:B BREAK:",0DH
MKEY2:	DB	" OR SHIFT+BREAK",0DH
MSDF0:	DB	"SD-CARD INITIALIZE ERROR",0DH
MSDF1:	DB	"NOT FIND FILE",0DH
MSDF3:	DB	"FILE EXIST",0DH
MSDF4:	DB	"COMMAND FAILED!",0DH
MSDE:	DB	" ERROR",0DH
