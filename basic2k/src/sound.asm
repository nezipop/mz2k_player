; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; sound.asm -- 2K BASIC: the monitor's BELL, SOUT, MELDY, XTEMP and the BASIC's MUSIC, TEMPO.
;   As MZ-1Z001 is seen to do (basic2k/NOTES.md): the speaker is PC2 (E3h = 05h / 04h), a half wave lasts
;   26 x HL + 61 T; MUSIC's notes are SOUT with a pitch and a number of waves from tables made from what was measured.

MTEMPO	EQU	BWORK+445H	; 1: the tempo 1-7
MLEN	EQU	BWORK+446H	; 1: the length (0-9) a note without one takes (it stays from the last note given one)
MOCT	EQU	BWORK+447H	; 1: the octave of the note being read: 0 low, 1 middle, 2 high
MSHP	EQU	BWORK+448H	; 1: # seen
MREST	EQU	BWORK+449H	; 1: the note is a rest
MCNT	EQU	BWORK+450H	; 2: characters left to play (MELDY: FFFFh)

; SOUT: BC waves of pitch HL (a half wave 26 x HL + 61 T; HL = 0: 65536, BC = 0: 65536 waves).  Keeps all
SOUT:	PUSH	AF
	PUSH	BC
	PUSH	DE
	LD	A,05H		; (MTONE: 05h sound, 04h silent: a rest)
SOUTA:	LD	(MTONE),A
SOUT1:	LD	A,(MTONE)
	OUT	(PPICW),A	; the first half
	LD	D,H
	LD	E,L
	NOP
	NOP
	NOP
	NOP
	NOP
	NOP
	NOP
	NOP
	NOP
	NOP
SOUT2:	DEC	DE
	LD	A,D
	OR	E
	JR	NZ,SOUT2
	LD	A,04H
	OUT	(PPICW),A	; the second half
	LD	D,H
	LD	E,L
	NOP
	NOP
SOUT3:	DEC	DE
	LD	A,D
	OR	E
	JR	NZ,SOUT3
	DEC	BC
	LD	A,B
	OR	C
	JP	NZ,SOUT1
	POP	DE
	POP	BC
	POP	AF
	RET
MTONE	EQU	BWORK+44AH	; 1
; the same, silent (a rest)
SOUTR:	PUSH	AF
	PUSH	BC
	PUSH	DE
	LD	A,04H
	JR	SOUTA

; BELL: a short beep.  Keeps all
BELL:	PUSH	HL
	PUSH	BC
	LD	HL,96
	LD	BC,48
	CALL	SOUT
	POP	BC
	POP	HL
	RET

; XTEMP: the tempo A (1 slow - 7 fast)
XTEMP:	LD	(MTEMPO),A
	RET

; MELDY: play the music data at DE (as MUSIC's, to 0Dh or '*').  -> CY = 1 when BREAK stopped it
MELDY:	PUSH	HL
	PUSH	DE
	PUSH	BC
	LD	HL,0FFFFH
	LD	(MCNT),HL
	CALL	MPLAY
	POP	BC
	POP	DE
	POP	HL
	RET
; play from DE to 0Dh or '*': CY = 1 BREAK (down when a note starts)
MPLAY:	LD	A,1
	LD	(MOCT),A
	XOR	A
	LD	(MSHP),A
MPLAY1:	CALL	MGETC
	CP	0DH
	RET	Z		; (CY = 0)
	CP	'*'
	RET	Z
	CP	'-'
	JR	Z,MPLM
	CP	'+'
	JR	Z,MPLP
	CP	'#'
	JR	Z,MPLS
	CP	'R'
	JR	Z,MPLR
	LD	HL,MNOTES	; C D E F G A B -> 0 2 4 5 7 9 11
	LD	B,0
MPLAY2:	LD	C,(HL)
	INC	C
	DEC	C
	JR	Z,MPLAY1	; not a note: passed over
	INC	HL
	CP	C
	JR	Z,MPLAY3
	INC	HL
	JR	MPLAY2
MPLM:	XOR	A		; - : low (the last sign before the note counts)
	JR	MPLM1
MPLP:	LD	A,2		; + : high
MPLM1:	LD	(MOCT),A
	JR	MPLAY1
MPLS:	LD	A,1
	LD	(MSHP),A
	JR	MPLAY1
MPLR:	LD	A,1
	LD	(MREST),A
	JR	MPLAY4
MPLAY3:	LD	A,(HL)		; the note's number in its octave
	LD	HL,MSHP
	ADD	A,(HL)		; (# : one up; #B is the next C)
	LD	(MNOTE),A
	XOR	A
	LD	(MREST),A
MPLAY4:	LD	HL,(MCNT)	; a length?
	LD	A,H
	OR	L
	JR	Z,MPLAY5
	LD	A,(DE)
	SUB	'0'
	JR	C,MPLAY5
	CP	10
	JR	NC,MPLAY5
	LD	(MLEN),A
	CALL	MGETC
MPLAY5:	CALL	BRKEY		; BREAK down: stop
	JR	NZ,MPLAY6
	CALL	BRKUP
	SCF
	RET
MPLAY6:	PUSH	DE
	CALL	MNOTEP		; HL = the pitch, BC = the waves
	LD	A,(MREST)
	OR	A
	JR	NZ,MPLAY7
	CALL	SOUT
	JR	MPLAY8
MPLAY7:	CALL	SOUTR
MPLAY8:	POP	DE
	JP	MPLAY
; the next character (none left: 0Dh)
MGETC:	PUSH	HL
	LD	HL,(MCNT)
	LD	A,H
	OR	L
	LD	A,0DH
	JR	Z,MGETC1
	DEC	HL
	LD	(MCNT),HL
	LD	A,(DE)
	INC	DE
MGETC1:	POP	HL
	RET
; the note (MNOTE, MOCT; a rest: middle C) -> HL = pitch, BC = waves (unit x (8 - tempo) x the length's 32nds / 2)
MNOTEP:	LD	A,(MREST)
	OR	A
	LD	A,(MNOTE)
	LD	B,1
	JR	Z,MNTP1
	XOR	A		; a rest: as middle C
	LD	B,A
	INC	B
	JR	MNTP2
MNTP1:	LD	A,(MOCT)
	LD	B,A
	LD	A,(MNOTE)
MNTP2:	LD	E,A
	LD	D,0
	LD	HL,MPITCH
	ADD	HL,DE
	ADD	HL,DE
	LD	A,(HL)
	INC	HL
	LD	H,(HL)
	LD	L,A		; middle octave's pitch
	PUSH	HL
	LD	HL,MUNIT
	ADD	HL,DE
	LD	C,(HL)		; middle octave's unit
	POP	HL
	LD	A,B
	OR	A
	JR	NZ,MNTP3
	ADD	HL,HL		; low: pitch x 2, unit / 4 x 2
	SRL	C
	SRL	C
	SLA	C
	JR	MNTP4
MNTP3:	DEC	A
	JR	Z,MNTP4
	SRL	H		; high: pitch / 2, unit x 2
	RR	L
	SLA	C
MNTP4:	PUSH	HL
	LD	A,(MTEMPO)	; waves = unit / 2 x (8 - tempo) x the length's 32nds
	LD	B,A
	LD	A,8
	SUB	B
	LD	B,A
	SRL	C
	LD	HL,0
	LD	D,0
	LD	E,C
MNTP5:	ADD	HL,DE
	DJNZ	MNTP5
	LD	A,(MLEN)
	LD	E,A
	LD	D,0
	PUSH	HL
	LD	HL,MLENS
	ADD	HL,DE
	LD	B,(HL)
	POP	DE
	LD	HL,0
MNTP6:	ADD	HL,DE
	DJNZ	MNTP6
	LD	B,H
	LD	C,L
	POP	HL
	RET
MNOTE	EQU	BWORK+44BH	; 1
MNOTES:	DB	'C',0,'D',2,'E',4,'F',5,'G',7,'A',9,'B',11,0
; the middle octave (C - B, and #B = the next C): pitch (SOUT's HL) and waves x 2 a 32nd at tempo 7
MPITCH:	DW	293,277,261,246,233,220,207,195,184,174,164,155,146
MUNIT:	DB	16,16,18,20,20,22,22,24,26,26,28,30,32
MLENS:	DB	1,2,3,4,6,8,12,16,24,32

; MUSIC x$ [, y$ ...]
STMUS:	CALL	EXPR
	CALL	STRCHK
	PUSH	HL
	LD	A,(STRL)	; played from the string itself
	LD	L,A
	LD	H,0
	LD	(MCNT),HL
	LD	DE,(STRP)
	CALL	MPLAY
	POP	HL
	JP	C,PBREAK
	CALL	SKCOM
	RET	NZ
	JR	STMUS

; TEMPO x (1-7)
STTEMP:	CALL	BYTEARG
	OR	A
	JP	Z,ERR3
	CP	8
	JP	NC,ERR3
	LD	(MTEMPO),A
	RET
