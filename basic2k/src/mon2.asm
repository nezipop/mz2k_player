; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; mon2.asm -- 2K BASIC: MON's tape commands (as MZ-1Z001's monitor is seen to work; our own code, tape.asm's parts).
;   L: "FILE NAME:" (none: the first file; FOUND name only when one is asked for), LOADING name, the body to its address
;   (any type), then a jump to its start address.  V: the same, compared: OK / CHECK SUM ERROR.  S: FILE NAME, S-ADR, E-ADR
;   (below S-ADR: S-ADR asked again), J-ADR, WRITING name, a type 1 file.  Names: the first 16 characters

MONT:	LD	C,0		; L, V, S
	CP	'L'
	JR	Z,MONL
	INC	C
	CP	'V'
	JR	Z,MONL
	CP	'S'
	JP	NZ,MONP
	JP	MONS		; S (mon4.asm)
MONL:	LD	A,C		; L, V: the mode kept while headers are read
	LD	(TMSAVE),A
	IF	SD
	CALL	MNAMEL		; (SD: no name here: "DOS FILE:" asks for the file)
	ELSE
	CALL	MNAME
	ENDIF
	CALL	TPLAY
MONL1:	XOR	A
	LD	(TMODE),A
	LD	A,36
	LD	HL,THDR
	LD	DE,128
	CALL	TRBLK
	JR	C,MONL1
	LD	A,(TNAME)
	CP	0DH
	JR	Z,MONL2
	LD	DE,MFOUND
	CALL	TMSGU
	CALL	TNAMEEQ
	JR	NZ,MONL1
MONL2:	LD	A,(TMSAVE)
	LD	(TMODE),A
	LD	DE,MLOADG
	OR	A
	JR	Z,MONL3
	LD	DE,MVERIF
MONL3:	CALL	TMSGU
	LD	HL,(THDR+14H)
	LD	DE,(THDR+12H)
	LD	A,18
	CALL	TRBLK
	PUSH	AF
	CALL	TSTOP
	POP	AF
	JP	C,TLDERR	; CHECK SUM ERROR, then "*" (TBRK)
	LD	A,(TMODE)
	OR	A
	JR	NZ,MONL4
	LD	HL,(THDR+16H)	; L: its start
	LD	DE,MONP
	PUSH	DE
	JP	(HL)
MONL4:	LD	DE,MOK		; V: OK
	CALL	MSG
	JP	MONP
; "FILE NAME:" and the name typed -> TNAME (16 characters at most, 0Dh after)
MNAME:	LD	DE,MFNAME
	CALL	MASK
	LD	HL,LINEBUF+10
	LD	DE,TNAME
	LD	B,16
MNAM1:	LD	A,(HL)
	CP	0DH
	JR	Z,MNAM2
	LD	(DE),A
	INC	HL
	INC	DE
	DJNZ	MNAM1
MNAM2:	LD	A,0DH
	LD	(DE),A
	RET
MFNAME:	DB	"FILE NAME:",0DH
