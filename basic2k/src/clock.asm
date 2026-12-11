; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; clock.asm -- 2K BASIC: the clock (monitor TIMST / TIMRD, the BASIC's TI$).  As MZ-1Z001 is seen to use the 8253:
;   counter 0 (mode 2) divides by 31250 to make seconds, counter 1 (mode 2, 43200) counts them over 12 hours,
;   counter 2 (mode 2, from 0) counts the 12 hours.  The time set is kept here; reading adds what the counters counted.

TIMEB	EQU	BWORK+453H	; 1: AM (0) / PM (1) when set
TIMES	EQU	BWORK+15AH	; 2: the seconds (0-43199) when set
TIMC2	EQU	BWORK+15CH	; 2: counter 2 when set
TIBUF	EQU	DIGBUF		; TI$'s 6 digits (a buffer FOUT uses too)

PITC	EQU	0E7H
; the counters' modes (at the start)
PITINI:	LD	A,34H
	OUT	(PITC),A
	LD	A,74H
	OUT	(PITC),A
	LD	A,0B4H
	OUT	(PITC),A
	XOR	A
	OUT	(0E6H),A
	OUT	(0E6H),A
	LD	DE,0
	JR	TIMST
; TIMST: set the clock: A = 0 AM / 1 PM, DE = seconds (0-43199)
TIMST:	PUSH	AF
	PUSH	HL
	AND	1
	LD	(TIMEB),A
	LD	(TIMES),DE
	LD	A,0C1H		; counter 1 = 43201, counter 0 = 2, both started again (F0h) ...
	OUT	(0E5H),A
	LD	A,0A8H
	OUT	(0E5H),A
	LD	A,2
	OUT	(0E4H),A
	XOR	A
	OUT	(0E4H),A
	OUT	(0F0H),A
TIMST1:	LD	A,44H		; ... until counter 1 has counted one: it is 43200 now
	OUT	(PITC),A
	IN	A,(0E5H)
	LD	L,A
	IN	A,(0E5H)
	LD	H,A
	PUSH	DE
	LD	DE,43201
	OR	A
	SBC	HL,DE
	POP	DE
	JR	NC,TIMST1
	LD	A,0C0H		; then 43200 and 31250 for the counts after this one
	OUT	(0E5H),A
	LD	A,0A8H
	OUT	(0E5H),A
	LD	A,12H
	OUT	(0E4H),A
	LD	A,7AH
	OUT	(0E4H),A
	CALL	RDC2
	LD	(TIMC2),HL
	POP	HL
	POP	AF
	RET
; HL = counter 2 now
RDC2:	LD	A,84H
	OUT	(PITC),A
	IN	A,(0E6H)
	LD	L,A
	IN	A,(0E6H)
	LD	H,A
	RET
; TIMRD: read the clock: -> A = 0 AM / 1 PM, DE = seconds
TIMRD:	PUSH	HL
	PUSH	BC
	LD	A,44H		; counter 1: 43200 - it = T, the seconds left of its 12 hours
	OUT	(PITC),A
	IN	A,(0E5H)
	LD	C,A
	IN	A,(0E5H)
	LD	B,A		; BC = T (1-43200)
	LD	HL,(TIMES)
	OR	A
	SBC	HL,BC
	LD	E,1
	JR	NC,TIMRD1	; set + counted >= 12 hours: on into the next half (HL = set - T)
	ADD	HL,BC
	LD	DE,43200
	EX	DE,HL
	OR	A
	SBC	HL,BC		; the seconds counted
	ADD	HL,DE		; + the time set
	LD	E,0
TIMRD1:	PUSH	HL
	PUSH	DE
	CALL	RDC2		; the 12 hours counted: counter 2 when set - now (it counts down)
	EX	DE,HL
	LD	HL,(TIMC2)
	OR	A
	SBC	HL,DE
	POP	DE
	LD	A,(TIMEB)
	ADD	A,L
	ADD	A,E
	AND	1
	POP	DE
	POP	BC
	POP	HL
	RET

; TI$ (read): "hhmmss"
FNTIS:	PUSH	HL
	CALL	TIMRD
	EX	DE,HL
	LD	B,A		; hours = seconds / 3600 (+ 12 for PM)
	LD	DE,3600
	CALL	DIVSUB
	OR	A
	JR	Z,FNTIS1
	LD	A,12
FNTIS1:	ADD	A,C
	LD	DE,TIBUF
	CALL	TWODIG
	PUSH	DE
	LD	DE,60
	CALL	DIVSUB
	POP	DE
	LD	A,C
	CALL	TWODIG
	LD	A,L
	CALL	TWODIG
	LD	HL,TIBUF
	LD	C,6
	CALL	SNEW
	POP	HL
	RET
; C = HL / DE (by subtracting), HL = the rest; A = B (kept)
DIVSUB:	LD	C,0
DIVS1:	OR	A
	SBC	HL,DE
	JR	C,DIVS2
	INC	C
	JR	DIVS1
DIVS2:	ADD	HL,DE
	LD	A,B
	RET
; A (0-99) -> two digits at DE
TWODIG:	PUSH	BC
	LD	C,'0'-1
TWOD1:	INC	C
	SUB	10
	JR	NC,TWOD1
	ADD	A,'0'+10
	EX	DE,HL
	LD	(HL),C
	INC	HL
	LD	(HL),A
	INC	HL
	EX	DE,HL
	POP	BC
	RET

; TI$ = "hhmmss" (6 digits, hh 0-23, mm and ss 0-59, else Error 3).  HL after "TI$"
LETTI:	LD	C,'='
	CALL	EXPECT
	CALL	EXPR
	CALL	STRCHK
	PUSH	HL
	LD	A,(STRL)
	CP	6
	JP	NZ,ERR3
	LD	HL,(STRP)
	CALL	GET2D		; hours
	CP	24
	JP	NC,ERR3
	LD	B,0
	CP	12
	JR	C,LETTI1
	SUB	12
	INC	B
LETTI1:	PUSH	BC
	LD	DE,0
	OR	A
	JR	Z,LETTI3
	LD	C,A
LETTI2:	PUSH	HL
	LD	HL,3600
	ADD	HL,DE
	EX	DE,HL
	POP	HL
	DEC	C
	JR	NZ,LETTI2
LETTI3:	CALL	GET2D		; minutes
	CP	60
	JP	NC,ERR3
	OR	A
	JR	Z,LETTI5
	LD	C,A
LETTI4:	PUSH	HL
	LD	HL,60
	ADD	HL,DE
	EX	DE,HL
	POP	HL
	DEC	C
	JR	NZ,LETTI4
LETTI5:	CALL	GET2D		; seconds
	CP	60
	JP	NC,ERR3
	EX	DE,HL
	LD	C,A
	LD	B,0
	ADD	HL,BC
	EX	DE,HL
	POP	BC
	LD	A,B
	CALL	TIMST
	POP	HL
	RET
; two digits at HL -> A (not digits: Error 3)
GET2D:	CALL	GET1D
	LD	C,A
	ADD	A,A
	ADD	A,A
	ADD	A,C
	ADD	A,A		; x 10
	LD	C,A
	CALL	GET1D
	ADD	A,C
	RET
GET1D:	LD	A,(HL)
	INC	HL
	SUB	'0'
	JP	C,ERR3
	CP	10
	JP	NC,ERR3
	RET
