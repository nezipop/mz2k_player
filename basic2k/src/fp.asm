; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; fp.asm -- 2K BASIC: floating point (MZ-1Z001's number format, seen from outside: basic2k/NOTES.md)
;   Packed (5 bytes, as variables keep them): [E][m0][m1][m2][m3]
;     E bit 7 = sign (1 = plus, 0 = minus), bits 6-0 = exponent + 40h (0 = the number is 0)
;     m3..m0 = mantissa, m3 bit 7 always 1 (0.1xxx binary), value = 0.m * 2^(exponent)
;   Unpacked working numbers (FAC and ARG): sign (00h plus / 80h minus), exponent (signed 16 bits, true value),
;   mantissa 4 bytes (little endian, top bit set unless zero), guard byte.  Zero: mantissa top byte 0.
;   Exponent range when packed: -63..+63 (bigger: Error 2, smaller: 0)

FAC	EQU	BWORK+120H	; 8: sign, exp lo, exp hi, guard, m0, m1, m2, m3  (8)
FACS	EQU	FAC
FACE	EQU	FAC+1
FACG	EQU	FAC+3
FACM	EQU	FAC+4
ARG	EQU	BWORK+128H	; 8
ARGS	EQU	ARG
ARGE	EQU	ARG+1
ARGG	EQU	ARG+3
ARGM	EQU	ARG+4
FTMP	EQU	BWORK+130H	; 8 bytes: product / remainder
FTMP2	EQU	BWORK+138H	; 8
FCNT	EQU	BWORK+140H	; 1: loop count
NUMACC	EQU	BWORK+141H	; 4: FIN: the digits as a 32-bit number while they fit
FINBIG	EQU	BWORK+145H	; 1: FIN: they did not fit: FAC from there on
FPK	EQU	BWORK+148H	; 5: a packed number for the helpers
FPK2	EQU	BWORK+150H	; 5
DECEX	EQU	BWORK+158H	; 2: decimal exponent (input / output)
DIGBUF	EQU	BWORK+160H	; 16: digits for output
NUMBUF	EQU	BWORK+170H	; 24: a number as text (FOUT)
FINDOT	EQU	BWORK+188H	; 1
FINDIG	EQU	BWORK+189H	; 1

; ---- move numbers ----
; (HL) packed -> FAC / ARG
FLD:	LD	DE,FAC
	JR	UNPK
FLDA:	LD	DE,ARG
UNPK:	PUSH	HL		; (keeps HL, DE; not BC)
	PUSH	DE
	LD	C,(HL)		; E byte
	INC	HL
	LD	A,C
	AND	80H
	XOR	80H		; plus -> 00h, minus -> 80h
	LD	(DE),A
	INC	DE
	LD	A,C
	AND	7FH
	JR	Z,UNPKZ
	SUB	40H		; true exponent (sign extended)
	LD	(DE),A
	INC	DE
	SBC	A,A
	LD	(DE),A
	INC	DE
	XOR	A
	LD	(DE),A		; guard = 0
	INC	DE
	LDI			; mantissa m0..m3
	LDI
	LDI
	LDI
	POP	DE
	POP	HL
	RET
UNPKZ:	INC	DE		; zero: mantissa top byte 0
	INC	DE
	LD	(DE),A
	INC	DE
	INC	DE
	INC	DE
	INC	DE
	LD	(DE),A
	POP	DE
	POP	HL
	RET

; FAC -> (HL) packed (rounded with the guard byte; range checked)
FST:	PUSH	HL
	CALL	FROUND
	POP	HL
	LD	A,(FACM+3)
	OR	A
	JR	Z,FSTZ
	LD	DE,(FACE)
	LD	A,D		; exponent must be -63..63
	OR	A
	JR	Z,FST1
	INC	A
	JR	NZ,FSTOV
	LD	A,E		; negative: E >= -63 ?
	CP	0C1H
	JR	C,FSTZ		; too small: 0
	JR	FST2
FST1:	LD	A,E
	CP	64
	JR	NC,FSTOV
FST2:	LD	A,E
	ADD	A,40H
	AND	7FH
	LD	B,A
	LD	A,(FACS)
	XOR	80H
	OR	B
	LD	(HL),A
	INC	HL
	LD	DE,FACM
	EX	DE,HL
	LD	BC,4
	LDIR
	RET
FSTZ:	LD	(HL),80H	; zero = 80 00 00 00 00
	INC	HL
	XOR	A
	LD	(HL),A
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(HL),A
	RET
FSTOV:	LD	A,2		; overflow: Error 2
	JP	BERROR

; round the FAC's mantissa with its guard byte (guard >= 80h: up), guard = 0
FROUND:	LD	A,(FACG)
	OR	A
	RET	Z
	RLA
	LD	A,0
	LD	(FACG),A
	RET	NC
	PUSH	HL
	CALL	FROUN1
	POP	HL
	RET
FROUN1:	LD	HL,FACM
	INC	(HL)
	RET	NZ
	INC	HL
	INC	(HL)
	RET	NZ
	INC	HL
	INC	(HL)
	RET	NZ
	INC	HL
	INC	(HL)
	RET	NZ
	LD	(HL),80H	; carried out: 1.000 -> 0.1000, exponent + 1
	LD	HL,(FACE)
	INC	HL
	LD	(FACE),HL
	RET

; ARG rounded with its guard byte (as FROUND for FAC)
AROUND:	LD	A,(ARGG)
	OR	A
	RET	Z
	RLA
	LD	A,0
	LD	(ARGG),A
	RET	NC
	PUSH	HL
	LD	HL,ARGM
	INC	(HL)
	JR	NZ,AROUN1
	INC	HL
	INC	(HL)
	JR	NZ,AROUN1
	INC	HL
	INC	(HL)
	JR	NZ,AROUN1
	INC	HL
	INC	(HL)
	JR	NZ,AROUN1
	LD	(HL),80H
	LD	HL,(ARGE)
	INC	HL
	LD	(ARGE),HL
AROUN1:	POP	HL
	RET

; copy FAC <-> ARG
FTOA:	LD	HL,FAC
	LD	DE,ARG
	LD	BC,8
	LDIR
	RET
ATOF:	LD	HL,ARG
	LD	DE,FAC
	LD	BC,8
	LDIR
	RET
FSWAP:	PUSH	HL		; (keeps HL, DE, BC)
	PUSH	DE
	LD	HL,(FAC)
	LD	DE,(ARG)
	LD	(FAC),DE
	LD	(ARG),HL
	LD	HL,(FAC+2)
	LD	DE,(ARG+2)
	LD	(FAC+2),DE
	LD	(ARG+2),HL
	LD	HL,(FAC+4)
	LD	DE,(ARG+4)
	LD	(FAC+4),DE
	LD	(ARG+4),HL
	LD	HL,(FAC+6)
	LD	DE,(ARG+6)
	LD	(FAC+6),DE
	LD	(ARG+6),HL
	POP	DE
	POP	HL
	RET

FZERO:	XOR	A		; FAC = 0
	LD	(FACM+3),A
	LD	(FACG),A
	LD	(FACS),A
	RET
ISZERO:	LD	A,(FACM+3)	; Z = 1 when FAC is 0
	OR	A
	RET

FNEG:	CALL	ISZERO
	RET	Z
	LD	A,(FACS)
	XOR	80H
	LD	(FACS),A
	RET

; ---- FAC must stay in the packed range: exponent above 63 -> Error 2, below -63 -> 0 (as MZ-1Z001) ----
FRANGE:	CALL	ISZERO
	RET	Z
	PUSH	HL
	LD	HL,(FACE)
	LD	A,H
	OR	A
	JR	Z,FRNG1
	INC	A
	JR	NZ,FRNGO
	LD	A,L		; negative
	CP	0C1H
	POP	HL
	RET	NC
	JP	FZERO
FRNG1:	LD	A,L
	CP	64
	POP	HL
	RET	C
	JP	FSTOV
FRNGO:	POP	HL
	BIT	7,H
	JP	Z,FSTOV
	JP	FZERO

; ---- normalize FAC: shift left until the top bit is set ----
FNORM:	LD	A,(FACM+3)
	OR	A
	RET	M
	PUSH	HL		; (keeps HL, DE, BC)
	PUSH	DE
	PUSH	BC
	LD	HL,(FACG)	; L guard, H m0
	LD	DE,(FACM+1)	; E m1, D m2
	LD	C,A		; C m3
	OR	D
	OR	E
	OR	H
	OR	L
	JR	Z,FNORMZ
	LD	B,0		; B = the shift count
FNORM2:	LD	A,C		; whole bytes first
	OR	A
	JR	NZ,FNORM1
	LD	C,D
	LD	D,E
	LD	E,H
	LD	H,L
	LD	L,A
	LD	A,B
	ADD	A,8
	LD	B,A
	JR	FNORM2
FNORM1:	BIT	7,C		; then bits
	JR	NZ,FNORM3
	SLA	L
	RL	H
	RL	E
	RL	D
	RL	C
	INC	B
	JR	FNORM1
FNORM3:	LD	(FACG),HL
	LD	(FACM+1),DE
	LD	A,C
	LD	(FACM+3),A
	LD	HL,(FACE)	; the exponent - the count
	LD	E,B
	LD	D,0
	OR	A
	SBC	HL,DE
	LD	(FACE),HL
	POP	BC
	POP	DE
	POP	HL
	RET
FNORMZ:	POP	BC
	POP	DE
	POP	HL
	JP	FZERO


; shift the 5 bytes at HL (guard first, top last) right one bit (top bit from carry)
SHR5:	PUSH	HL
	INC	HL
	INC	HL
	INC	HL
	INC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	POP	HL
	RET

; ---- FAC = FAC + ARG ----
FSUB:	LD	A,(ARGS)	; FAC = FAC - ARG
	XOR	80H
	LD	(ARGS),A
FADD:	LD	A,(ARGM+3)
	OR	A
	RET	Z		; + 0
	CALL	ISZERO
	JP	Z,ATOF		; 0 + ARG
	XOR	A		; as MZ-1Z001: no guard bits, the smaller one's low bits are dropped (2026-12-03)
	LD	(FACG),A
	LD	(ARGG),A
	; the bigger exponent into FAC
	LD	HL,(FACE)
	LD	DE,(ARGE)
	OR	A
	SBC	HL,DE		; FAC.e - ARG.e (signed)
	BIT	7,H
	JR	Z,FADD1
	CALL	FSWAP
	LD	HL,(FACE)
	LD	DE,(ARGE)
	OR	A
	SBC	HL,DE
FADD1:	; HL = shift count for ARG (>= 0)
	LD	A,H
	OR	A
	RET	NZ		; far smaller: FAC stays
	LD	A,L
	CP	41
	RET	NC
	OR	A
	JR	Z,FADD3
	LD	B,A		; ARG >> B: whole bytes first, then bits (in registers)
	LD	HL,(ARGG)	; L guard, H m0
	LD	DE,(ARGM+1)	; E m1, D m2
	LD	A,(ARGM+3)
	LD	C,A		; C m3
FADD8:	LD	A,B
	CP	8
	JR	C,FADD9
	SUB	8
	LD	B,A
	LD	L,H
	LD	H,E
	LD	E,D
	LD	D,C
	LD	C,0
	JR	FADD8
FADD9:	OR	A
	JR	Z,FADD10
FADD2:	SRL	C
	RR	D
	RR	E
	RR	H
	RR	L
	DJNZ	FADD2
FADD10:	LD	(ARGG),HL
	LD	(ARGM+1),DE
	LD	A,C
	LD	(ARGM+3),A
FADD3:	XOR	A
	LD	(ARGG),A
	LD	A,(FACS)
	LD	B,A
	LD	A,(ARGS)
	XOR	B
	JP	M,FADDSB
	; same sign: add the 5 bytes
	LD	HL,FACG
	LD	DE,ARGG
	LD	B,5
	OR	A
FADD4:	LD	A,(DE)
	ADC	A,(HL)
	LD	(HL),A
	INC	HL
	INC	DE
	DJNZ	FADD4
	RET	NC
	SCF			; carried: shift right, exponent + 1
	LD	HL,FACG
	CALL	SHR5
	XOR	A		; (the bit that fell out is dropped)
	LD	(FACG),A
	LD	HL,(FACE)
	INC	HL
	LD	(FACE),HL
	RET
FADDSB:	; signs differ: FAC = FAC - ARG (magnitudes); if negative, swap the sign
	LD	HL,FACG
	LD	DE,ARGG
	LD	B,5
	OR	A
FADD5:	LD	A,(HL)
	EX	DE,HL
	SBC	A,(HL)
	EX	DE,HL
	LD	(HL),A
	INC	HL
	INC	DE
	DJNZ	FADD5
	JR	NC,FADD7
	; negative: two's complement the 5 bytes, flip the sign
	LD	HL,FACG
	LD	B,5
	SCF
FADD6:	LD	A,(HL)
	CPL
	ADC	A,0
	LD	(HL),A
	INC	HL
	DJNZ	FADD6
	LD	A,(FACS)
	XOR	80H
	LD	(FACS),A
FADD7:	LD	HL,(FACM+2)	; a difference of 62 units of the last place or less is 0 (as MZ-1Z001)
	LD	A,H
	OR	L
	JP	NZ,FNORM
	LD	A,(FACM+1)
	OR	A
	JP	NZ,FNORM
	LD	A,(FACM)
	CP	63
	JP	NC,FNORM
	JP	FZERO

; ---- FAC = FAC * ARG ----
FMUL:	CALL	ISZERO
	RET	Z
	LD	A,(ARGM+3)
	OR	A
	JP	Z,FZERO
	LD	A,(FACS)	; sign
	LD	B,A
	LD	A,(ARGS)
	XOR	B
	LD	(FACS),A
	LD	HL,(FACE)	; exponent = sum
	LD	DE,(ARGE)
	ADD	HL,DE
	LD	(FACE),HL
	; as MZ-1Z001 (2026-12-03): ARGM's bits from the top; a 40-bit register xr = FACM x 256 moves right a bit each step
	;   (its low bits fall off) and is added to the 41-bit sum acc whenever the bit is 1.  acc: overflow bit in B', H L
	;   H' L' A (bits 39..0).  xr: D E D' E' C.  The bits are taken from B (a 1 put in first marks the end of the
	;   byte), the bytes counted in C', ARGM+3 first (IX).  Then acc / 512 is the mantissa, the bit below it the
	;   guard (rounded at once, as the real one does)
	PUSH	IX
	LD	DE,(FACM+2)
	EXX
	LD	DE,(FACM)
	LD	HL,0
	LD	BC,4		; B' = the overflow bit (0), C' = 4 bytes
	EXX
	LD	HL,0
	XOR	A
	LD	C,A
	LD	IX,ARGM+3
FMUL2:	LD	B,(IX+0)
	DEC	IX
	SCF
	RL	B		; carry = the bit
FMUL3:	JR	NC,FMUL6
	ADD	A,C
	EXX
	ADC	HL,DE
	EXX
	ADC	HL,DE
	JR	NC,FMUL6
	EXX			; (carried out of bit 39: happens once at most)
	INC	B
	EXX
FMUL6:	SRL	D
	RR	E
	EXX
	RR	D
	RR	E
	EXX
	RR	C
	SLA	B
	JR	NZ,FMUL3
	EXX
	DEC	C
	EXX
	JR	NZ,FMUL2
	LD	(FACG),A	; acc / 2 (the overflow bit comes in at the top)
	EXX
	LD	A,B
	EXX
	RRA
	RR	H
	RR	L
	EXX
	RR	H
	RR	L
	LD	(FACM),HL
	EXX
	LD	(FACM+2),HL
	LD	A,(FACG)
	RRA
	LD	(FACG),A
	POP	IX
	CALL	FNORM
	JP	FROUND

; ---- FAC = FAC / ARG ----
FDIV:	LD	A,(ARGM+3)
	OR	A
	JR	NZ,FDIV0
	LD	A,2		; / 0: Error 2 (as MZ-1Z001)
	JP	BERROR
FDIV0:	CALL	ISZERO
	RET	Z
	LD	A,(FACS)
	LD	B,A
	LD	A,(ARGS)
	XOR	B
	LD	(FACS),A
	LD	HL,(FACE)	; exponent = difference + 1
	LD	DE,(ARGE)
	OR	A
	SBC	HL,DE
	INC	HL
	LD	(FACE),HL
	; remainder R = C, H L (main), H' L' (alternate) = FACM (C an extra top byte); ARGM in D E and D' E', so each
	;   subtract, add back and doubling is one 16-bit step each half (2026-12-02: faster, the same bits).  40 quotient
	;   bits, a byte at a time in B (a 1 put in first falls out when the byte is full) to FTMP2+4 down to FTMP2
	LD	HL,(FACM)
	LD	DE,(ARGM)
	EXX
	LD	HL,(FACM+2)
	LD	DE,(ARGM+2)
	LD	C,0
	XOR	A		; as MZ-1Z001: only the 32 top quotient bits (floor), no guard byte (2026-12-03)
	LD	(FTMP2),A
	LD	A,4
	LD	(FCNT),A
FDIV1:	LD	B,1
FDIV2:	LD	A,C		; R >= ARGM? (R < 2 x ARGM: an extra top byte means yes; else the top bytes mostly say)
	OR	A
	JR	NZ,FDIV3
	LD	A,H
	CP	D
	JR	C,FDIV5		; (no: bit 0)
FDIV3:	EXX			; R - ARGM
	OR	A
	SBC	HL,DE
	EXX
	SBC	HL,DE
	LD	A,C
	SBC	A,0
	LD	C,A
	JR	NC,FDIV4	; it went: bit 1
	EXX			; it did not: put it back, bit 0
	ADD	HL,DE
	EXX
	ADC	HL,DE
	LD	A,C
	ADC	A,0
	LD	C,A
FDIV5:	OR	A
	JR	FDIV8
FDIV4:	SCF
FDIV8:	RL	B
	PUSH	AF		; (the byte full?)
	EXX			; R = R * 2
	ADD	HL,HL
	EXX
	ADC	HL,HL
	RL	C
	POP	AF
	JR	NC,FDIV2
	PUSH	HL		; a quotient byte
	LD	HL,FTMP2
	LD	A,(FCNT)
	ADD	A,L
	LD	L,A
	JR	NC,FDIV6
	INC	H
FDIV6:	LD	(HL),B
	POP	HL
	LD	A,(FCNT)
	DEC	A
	LD	(FCNT),A
	JR	NZ,FDIV1
	LD	HL,FTMP2	; FAC = Q (guard = 0)
	LD	DE,FACG
	LD	BC,5
	LDIR
	JP	FNORM

; ---- compare FAC with ARG: A = 0 equal, 1 FAC > ARG, FFh FAC < ARG ----
FCMP:	CALL	FROUND
	CALL	AROUND
	LD	A,(FACM+3)
	OR	A
	JR	NZ,FCMP1
	LD	A,(ARGM+3)	; FAC = 0: by ARG's sign
	OR	A
	RET	Z
	LD	A,(ARGS)
	OR	A
	LD	A,1
	RET	NZ		; ARG < 0: FAC bigger
	LD	A,0FFH
	RET
FCMP1:	LD	A,(ARGM+3)
	OR	A
	JR	NZ,FCMP2
	LD	A,(FACS)	; ARG = 0: by FAC's sign
	OR	A
	LD	A,1
	RET	Z
	LD	A,0FFH
	RET
FCMP2:	LD	A,(FACS)
	LD	B,A
	LD	A,(ARGS)
	CP	B
	JR	Z,FCMP3
	LD	A,B		; signs differ
	OR	A
	LD	A,1
	RET	Z
	LD	A,0FFH
	RET
FCMP3:	; same sign: compare magnitudes (exponent, then mantissa); minus flips
	LD	HL,(FACE)
	LD	DE,(ARGE)
	OR	A
	SBC	HL,DE
	JR	NZ,FCMP5
	LD	HL,FACM+3
	LD	DE,ARGM+3
	LD	B,4
FCMP4:	LD	A,(DE)
	CP	(HL)
	JR	NZ,FCMP6
	DEC	HL
	DEC	DE
	DJNZ	FCMP4
	XOR	A
	RET
FCMP5:	; HL = FAC.e - ARG.e (signed)
	LD	A,H
	RLA			; C = 1: FAC.e smaller
	CCF
	JR	FCMP7
FCMP6:	; C = 1: ARG byte < FAC byte: FAC bigger
FCMP7:	LD	A,1
	JR	C,FCMP8
	LD	A,0FFH
FCMP8:	LD	B,A
	LD	A,(FACS)
	OR	A
	LD	A,B
	RET	Z
	NEG
	RET

; ---- FAC = INT(FAC) (the biggest whole number not above it) ----
FINT:	CALL	FROUND
	CALL	ISZERO
	RET	Z
	LD	HL,(FACE)
	BIT	7,H
	JR	NZ,FINTSM	; below 1 in size
	LD	A,H
	OR	A
	RET	NZ
	LD	A,L
	CP	32
	RET	NC		; no fraction bits
	; clear the 32 - e fraction bits; note if any were set
	LD	A,32
	SUB	L
	LD	B,A		; bits to clear (from the bottom)
	LD	C,0		; any set?
	LD	HL,FACM
FINT1:	LD	A,B
	CP	8
	JR	C,FINT2
	LD	A,(HL)
	OR	C
	LD	C,A
	LD	(HL),0
	INC	HL
	LD	A,B
	SUB	8
	LD	B,A
	JR	FINT1
FINT2:	OR	A
	JR	Z,FINT4
	LD	D,B		; mask of the low B bits
	LD	A,0
FINT3:	SCF
	RLA
	DEC	D
	JR	NZ,FINT3
	LD	D,A
	AND	(HL)
	OR	C
	LD	C,A
	LD	A,D
	CPL
	AND	(HL)
	LD	(HL),A
FINT4:	LD	A,C
	OR	A
	RET	Z		; it was whole
	LD	A,(FACS)
	OR	A
	RET	Z		; plus: done
	LD	HL,FONE		; minus with a fraction: one less
	CALL	FLDA
	JP	FSUB
FINTSM:	; |x| < 1: 0, or -1 when minus
	LD	A,(FACS)
	OR	A
	JP	Z,FZERO
	LD	HL,FMONE
	JP	FLD

FONE:	DB	0C1H,0,0,0,80H	; 1
FMONE:	DB	041H,0,0,0,80H	; -1
FTEN:	DB	0C4H,0,0,0,0A0H	; 10
FHALF:	DB	0C0H,0,0,0,80H	; 0.5

; ---- FAC -> HL (signed 16 bits, rounded down as INT; -32768..65535 allowed) C = 1 out of range ----
FTOI:	CALL	FINT
	CALL	ISZERO
	LD	HL,0
	RET	Z
	LD	DE,(FACE)
	BIT	7,D
	RET	NZ		; (FINT made it 0 or -1; -1 has e = 1)
	LD	A,D
	OR	A
	SCF
	RET	NZ
	LD	A,E
	CP	17
	CCF
	RET	C		; 2^16 or more
	; HL = mantissa >> (32 - e): take m3 m2 and shift right 16 - e
	LD	HL,(FACM+2)
	LD	A,16
	SUB	E
	JR	Z,FTOI2
	LD	B,A
FTOI1:	SRL	H
	RR	L
	DJNZ	FTOI1
FTOI2:	LD	A,(FACS)
	OR	A
	RET	Z		; plus: 0..65535
	LD	A,H		; minus: must fit -32768
	CP	80H
	JR	C,FTOI3
	JR	NZ,FTOIE
	LD	A,L
	OR	A
	JR	NZ,FTOIE
FTOI3:	XOR	A		; HL = -HL
	SUB	L
	LD	L,A
	SBC	A,A
	SUB	H
	LD	H,A
	OR	A
	RET
FTOIE:	SCF
	RET

; ---- HL (unsigned 16 bits) -> FAC ----
ITOF:	LD	A,H
	OR	L
	JP	Z,FZERO
	XOR	A
	LD	(FACS),A
	LD	(FACG),A
	LD	(FACM),A
	LD	(FACM+1),A
	LD	(FACM+2),HL
	LD	HL,16
	LD	(FACE),HL
	JP	FNORM
; A (0-255) -> FAC
ATOFAC:	LD	L,A
	LD	H,0
	JR	ITOF

; ---- FAC = FAC * 10, FAC = FAC / 10 ----
FMUL10:	LD	HL,FTEN
	CALL	FLDA
	JP	FMUL
FDIV10:	LD	HL,FTEN
	CALL	FLDA
	JP	FDIV

; ======================================================================
;  decimal input: the number at (HL) -> FAC, HL after it (as MZ-1Z001 reads "1.5E3", ".5", "1E+3")
;    MZ-1Z001 (seen from outside, 2026-12-03; NOTES.md): the first 9 significant digits make a whole number N (later
;    digits only count as places), k = the places after the point - the exponent, and the value is
;    N x (10^-k rounded to 32 bits), rounded.  Here the same (FSCALE)
; ======================================================================
FIN:	LD	DE,0
	LD	(NUMACC),DE
	LD	(NUMACC+2),DE
	LD	(DECEX),DE
	XOR	A
	LD	(FINDOT),A
	LD	(FINDIG),A
FIN1:	LD	A,(HL)
	CP	20H
	JR	Z,FIN1S		; spaces inside a number are skipped
	CP	'.'
	JR	Z,FINDP
	CALL	ISDIG
	JR	C,FIN5
	SUB	'0'
	PUSH	HL
	LD	C,A
	LD	A,(FINDIG)
	CP	9
	JR	NZ,FIN2
	LD	A,(FINDOT)	; a 10th digit: not used; before the point it is still a place
	OR	A
	JR	NZ,FIN4
	LD	DE,1
	JR	FIN3A
FIN2:	OR	C
	JR	Z,FIN3		; a zero before the first digit: not counted
	LD	HL,FINDIG
	INC	(HL)
	LD	A,C
	CALL	FINACC
FIN3:	LD	A,(FINDOT)
	OR	A
	JR	Z,FIN4
	LD	DE,-1		; after the point: one place down
FIN3A:	LD	HL,(DECEX)
	ADD	HL,DE
	LD	(DECEX),HL
FIN4:	POP	HL
FIN1S:	INC	HL
	JR	FIN1
FINDP:	LD	A,(FINDOT)
	OR	A
	JR	NZ,FIN9		; a second point: the number ends
	INC	A
	LD	(FINDOT),A
	JR	FIN1S
FIN5:	CP	'E'		; exponent?  (spaces in it are skipped; three digits: Error 2, as MZ-1Z001)
	JR	NZ,FIN9
	CALL	FINSP
	LD	C,0		; sign of the exponent
	CP	'+'
	JR	Z,FIN6
	CP	'-'
	JR	NZ,FIN7
	DEC	C
FIN6:	CALL	FINSP
FIN7:	CALL	ISDIG
	JP	C,ERR1		; "2E": Error 1
	SUB	'0'
	LD	E,A
	CALL	FINSP
	CALL	ISDIG
	JR	C,FIN8
	SUB	'0'
	LD	D,A
	LD	A,E
	ADD	A,A
	ADD	A,A
	ADD	A,E
	ADD	A,A
	ADD	A,D
	LD	E,A
	CALL	FINSP
	CALL	ISDIG
	JP	NC,FSTOV
FIN8:	LD	D,0
	INC	C
	JR	NZ,FIN8Y
	XOR	A		; DE = -E
	SUB	E
	LD	E,A
	JR	Z,FIN8Y
	DEC	D
FIN8Y:	PUSH	HL
	LD	HL,(DECEX)
	ADD	HL,DE
	LD	(DECEX),HL
	POP	HL
FIN9:	CALL	FACCF		; FAC = N
	PUSH	HL
	CALL	FSCALE
	POP	HL
	RET
FINSP:	INC	HL		; the next character that is not a space
	LD	A,(HL)
	CP	20H
	JR	Z,FINSP
	RET
; NUMACC = NUMACC * 10 + A (it always fits: 9 digits at most)
FINACC:	PUSH	AF
	LD	HL,(NUMACC)
	LD	DE,(NUMACC+2)
	LD	B,H
	LD	C,L
	PUSH	DE
	ADD	HL,HL		; x 2
	RL	E
	RL	D
	ADD	HL,HL		; x 4
	RL	E
	RL	D
	ADD	HL,BC		; x 5
	EX	(SP),HL
	ADC	HL,DE
	EX	DE,HL
	POP	HL
	ADD	HL,HL		; x 10
	RL	E
	RL	D
	POP	AF
	LD	C,A
	LD	B,0
	ADD	HL,BC
	JR	NC,FINAC5
	INC	DE
FINAC5:	LD	(NUMACC),HL
	LD	(NUMACC+2),DE
	RET
; FAC = NUMACC (an integer)
FACCF:	PUSH	HL
	LD	HL,(NUMACC)
	LD	(FACM),HL
	LD	HL,(NUMACC+2)
	LD	(FACM+2),HL
	LD	A,H
	OR	L
	LD	HL,(NUMACC)
	OR	H
	OR	L
	JR	Z,FACCF1
	XOR	A
	LD	(FACS),A
	LD	(FACG),A
	LD	HL,32
	LD	(FACE),HL
	CALL	FNORM
	POP	HL
	RET
FACCF1:	POP	HL
	JP	FZERO
; FAC = 10^A (A = 1..9), exact
FP10:	LD	HL,1
	LD	(NUMACC),HL
	DEC	HL
	LD	(NUMACC+2),HL
FP10A:	PUSH	AF
	XOR	A
	CALL	FINACC
	POP	AF
	DEC	A
	JR	NZ,FP10A
	JR	FACCF

; FAC = FAC * 10^(DECEX), FAC = N: one multiplication by 10^k rounded to 32 bits, as MZ-1Z001 does it.
;   Down: 10^-1..10^-28 from the tables (fptab.asm, fptab2.asm; further down the result is 0 for any N).
;   Up: 10^1..10^9 exact, 10^10..10^18 = 10^(k-9) x 10^9 rounded (both exact, so the nearest)
FSCALE:	LD	HL,(DECEX)
	LD	A,H
	OR	L
	RET	Z
	LD	A,L
	BIT	7,H
	JR	NZ,FSCAL4
	INC	H		; up: 19..98 places is Error 2 and 99 or more gives 0, whatever N is (as MZ-1Z001: "0E19" is
	DEC	H		;   Error 2, "1E99" is 0)
	JP	NZ,FZERO
	CP	99
	JP	NC,FZERO
	CP	19
	JP	NC,FSTOV
	PUSH	AF
	LD	HL,FPK		; (N is kept packed while 10^k is made)
	CALL	FST
	POP	AF
	CP	10
	JR	C,FSCAL2
	SUB	9
	CALL	FP10
	CALL	FTOA
	LD	A,9
	CALL	FP10
	CALL	FMUL
	CALL	FROUND
	JR	FSCAL3
FSCAL2:	CALL	FP10
FSCAL3:	LD	HL,FPK
	JR	FSCAL6
FSCAL4:	INC	H		; down
	JP	NZ,FZERO
	CP	-28
	JP	C,FZERO
	NEG
	LD	HL,FPTABA-5
	CP	20
	JR	C,FSCAL5
	SUB	19
	LD	HL,FPTABB-5
	CALL	FSCAL5
	LD	HL,(FACE)	; (the table's 2^64 out again)
	LD	DE,-64
	ADD	HL,DE
	LD	(FACE),HL
	RET
FSCAL5:	LD	C,A
	ADD	A,A
	ADD	A,A
	ADD	A,C
	LD	C,A
	LD	B,0
	ADD	HL,BC
FSCAL6:	CALL	FLDA
	JP	FMUL

; ======================================================================
;  decimal output: FAC -> NUMBUF (text up to 0Dh) as MZ-1Z001 prints a number:
;    a space or "-", then 0.01 <= |x| < 1E8: fixed point (up to 8 digits); else ".ddddE+XX"
; ======================================================================
FOUT:	CALL	FROUND
	LD	HL,NUMBUF
	LD	A,(FACS)
	OR	A
	LD	A,' '
	JR	Z,FOUT1
	LD	A,'-'
FOUT1:	LD	(HL),A
	INC	HL
	CALL	ISZERO
	JR	NZ,FOUT2
	LD	(HL),'0'
	INC	HL
	LD	(HL),0DH
	RET
FOUT2:	PUSH	HL
	XOR	A
	LD	(FACS),A	; |x|
	LD	HL,0
	LD	(DECEX),HL
	CALL	FOUTI		; a whole number below 1E8: in 32 bits (the same digits, faster)
	JR	NC,FOUT6
	; scale to 1E7 <= v < 1E8: DECEX = how many times multiplied by 10
FOUT3:	LD	HL,F1E7
	CALL	FLDA
	CALL	FCMP
	CP	0FFH
	JR	NZ,FOUT4
	CALL	FMUL10		; v < 1E7: * 10
	LD	HL,(DECEX)
	INC	HL
	LD	(DECEX),HL
	JR	FOUT3
FOUT4:	LD	HL,F1E8
	CALL	FLDA
	CALL	FCMP
	CP	0FFH
	JR	Z,FOUT5
	CALL	FDIV10		; v >= 1E8: / 10
	LD	HL,(DECEX)
	DEC	HL
	LD	(DECEX),HL
	JR	FOUT4
FOUT5:	; round to a whole number: v + 0.5, then the integer part (32 bits)
	LD	HL,FHALF
	CALL	FLDA
	CALL	FADD
	CALL	FROUND
	CALL	F2L		; -> FTMP 4 bytes
	; 100000000 after rounding: 10000000, one less multiply
	LD	HL,(FTMP)
	LD	DE,0E100H	; 100000000 = 05F5E100h
	OR	A
	SBC	HL,DE
	JR	NZ,FOUT6
	LD	HL,(FTMP+2)
	LD	DE,05F5H
	OR	A
	SBC	HL,DE
	JR	NZ,FOUT6
	LD	HL,9680H	; 10000000 = 00989680h
	LD	(FTMP),HL
	LD	HL,0098H
	LD	(FTMP+2),HL
	LD	HL,(DECEX)
	DEC	HL
	LD	(DECEX),HL
FOUT6:	; 8 digits into DIGBUF: FTMP = q x 10000 + r, then 4 digits each
	LD	HL,(FTMP)
	LD	DE,(FTMP+2)
	EXX
	LD	HL,0		; (the remainder in HL', 10000 in DE')
	LD	DE,10000
	EXX
	LD	B,32
FOUT7:	ADD	HL,HL		; N = N x 2, its top bit into the remainder
	RL	E
	RL	D
	EXX
	ADC	HL,HL
	SBC	HL,DE		; (CY was 0: the remainder < 20000)
	JR	NC,FOUT7A
	ADD	HL,DE
	EXX
	JR	FOUT7B
FOUT7A:	EXX
	INC	L		; a quotient bit 1 (the quotient comes into N from the bottom)
FOUT7B:	DJNZ	FOUT7
	PUSH	HL		; q (< 10000)
	EXX
	PUSH	HL		; r
	EXX
	POP	BC
	POP	HL
	PUSH	BC
	LD	DE,DIGBUF
	CALL	DIG4
	POP	HL
	CALL	DIG4
	; E = 8 - DECEX: digits before the point (value = 0.digits * 10^E)
	LD	HL,8
	LD	DE,(DECEX)
	OR	A
	SBC	HL,DE
	LD	(DECEX),HL	; now E
	; how many digits to show (drop the zeros at the end)
	LD	HL,DIGBUF+7
	LD	C,8
FOUT8:	LD	A,(HL)
	CP	'0'
	JR	NZ,FOUT9
	DEC	HL
	DEC	C
	JR	NZ,FOUT8
FOUT9:	; C = significant digits (1-8)
	POP	HL		; the output place
	LD	DE,(DECEX)
	LD	A,D		; fixed if -1 <= E <= 8
	OR	A
	JR	Z,FOUTP
	INC	A
	JR	NZ,FOUTE
	LD	A,E
	CP	0FFH
	JR	NZ,FOUTE
	JR	FOUTF
FOUTP:	LD	A,E
	CP	9
	JR	NC,FOUTE
FOUTF:	; fixed point
	LD	A,D
	OR	E
	JR	Z,FOUTF0
	BIT	7,D
	JR	Z,FOUTF2
FOUTF0:	; E <= 0: "0." then -E zeros then the digits
	LD	(HL),'0'
	INC	HL
	LD	(HL),'.'
	INC	HL
	LD	A,E
	OR	A
	JR	Z,FOUTF1
	LD	(HL),'0'	; (E = -1: one zero)
	INC	HL
FOUTF1:	LD	DE,DIGBUF
	LD	B,C
FOUTF5:	LD	A,(DE)
	LD	(HL),A
	INC	HL
	INC	DE
	DJNZ	FOUTF5
	LD	(HL),0DH
	RET
FOUTF2:	; E >= 1: E digits, then "." and the rest if any
	LD	B,E		; (E = digits before the point)
	LD	DE,DIGBUF
FOUTF3:	LD	A,(DE)
	LD	(HL),A
	INC	HL
	INC	DE
	DEC	C
	DJNZ	FOUTF3
	LD	A,C
	OR	A
	JR	Z,FOUTF6
	BIT	7,A
	JR	NZ,FOUTF6	; (fewer significant digits than E: no fraction)
	LD	(HL),'.'
	INC	HL
	LD	B,C
	JR	FOUTF5
FOUTF6:	LD	(HL),0DH
	RET
FOUTE:	; ".digits" "E" sign two digits
	LD	(HL),'.'
	INC	HL
	LD	DE,DIGBUF
	LD	B,C
FOUTE1:	LD	A,(DE)
	LD	(HL),A
	INC	HL
	INC	DE
	DJNZ	FOUTE1
	LD	(HL),'E'
	INC	HL
	LD	DE,(DECEX)
	LD	A,'+'
	BIT	7,D
	JR	Z,FOUTE2
	XOR	A		; -E
	SUB	E
	LD	E,A
	LD	A,'-'
FOUTE2:	LD	(HL),A
	INC	HL
	LD	A,E
	LD	B,'0'-1
FOUTE3:	INC	B
	SUB	10
	JR	NC,FOUTE3
	ADD	A,10+'0'
	LD	(HL),B
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(HL),0DH
	RET

F1E7:	DB	0D8H,0,80H,96H,98H	; 10000000 = 0.98968 * 2^24
F1E8:	DB	0DBH,0,20H,0BCH,0BEH	; 100000000 = 0.BEBC2 * 2^27

; HL (0-9999) -> 4 digits at DE
DIG4:	LD	BC,1000
	CALL	DIG1
	LD	BC,100
	CALL	DIG1
	LD	BC,10
	CALL	DIG1
	LD	A,L
	JR	DIG2
DIG1:	LD	A,-1
	OR	A
DIG1A:	INC	A
	SBC	HL,BC
	JR	NC,DIG1A
	ADD	HL,BC
DIG2:	ADD	A,'0'
	LD	(DE),A
	INC	DE
	RET
; FAC (plus) a whole number 1 - 99999999: FTMP = it x 10 until >= 1E7, DECEX = how many times; CY = 0.  Else CY = 1
FOUTI:	LD	A,(FACG)
	OR	A
	SCF
	RET	NZ
	LD	HL,(FACE)
	LD	A,H
	OR	A
	SCF
	RET	NZ
	LD	A,L
	DEC	A
	CP	27		; exponent 1-27
	CCF
	RET	C
	LD	A,32		; shift right 32 - e: the bits going out must be 0
	SUB	L
	LD	B,A
	LD	HL,(FACM)
	LD	DE,(FACM+2)
FOUTI1:	LD	A,B		; whole bytes
	CP	8
	JR	C,FOUTI2
	LD	A,L
	OR	A
	SCF
	RET	NZ
	LD	L,H
	LD	H,E
	LD	E,D
	LD	D,0
	LD	A,B
	SUB	8
	LD	B,A
	JR	FOUTI1
FOUTI2:	OR	A
	JR	Z,FOUTI4
FOUTI3:	SRL	D
	RR	E
	RR	H
	RR	L
	RET	C		; a fraction
	DJNZ	FOUTI3
FOUTI4:	PUSH	HL		; < 100000000 (05F5E100h)?
	PUSH	DE
	LD	BC,0E100H
	OR	A
	SBC	HL,BC
	EX	DE,HL
	LD	BC,05F5H
	SBC	HL,BC
	POP	DE
	POP	HL
	CCF
	RET	C
FOUTI5:	PUSH	HL		; >= 10000000 (00989680h)?
	PUSH	DE
	LD	BC,9680H
	OR	A
	SBC	HL,BC
	EX	DE,HL
	LD	BC,0098H
	SBC	HL,BC
	POP	DE
	POP	HL
	JR	NC,FOUTI7
	ADD	HL,HL		; x 10 = x 8 + x 2
	RL	E
	RL	D
	PUSH	DE
	PUSH	HL
	ADD	HL,HL
	RL	E
	RL	D
	ADD	HL,HL
	RL	E
	RL	D
	POP	BC
	ADD	HL,BC
	EX	DE,HL
	POP	BC
	ADC	HL,BC
	EX	DE,HL
	LD	BC,(DECEX)
	INC	BC
	LD	(DECEX),BC
	JR	FOUTI5
FOUTI7:	LD	(FTMP),HL
	LD	(FTMP+2),DE
	OR	A
	RET
; FAC (whole, 0 <= x < 2^32) -> FTMP (4 bytes)
F2L:	XOR	A
	LD	HL,FTMP
	LD	(HL),A
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(HL),A
	INC	HL
	LD	(HL),A
	CALL	ISZERO
	RET	Z
	LD	HL,FACM
	LD	DE,FTMP
	LD	BC,4
	LDIR
	LD	A,(FACE)	; shift right 32 - e
	LD	B,A
	LD	A,32
	SUB	B
	RET	Z
	RET	C
	LD	B,A
F2L1:	LD	HL,FTMP+3
	SRL	(HL)
	DEC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	DEC	HL
	RR	(HL)
	DJNZ	F2L1
	RET

