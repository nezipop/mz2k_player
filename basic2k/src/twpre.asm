; Copyright (c) 2026 nezipop -- MIT License (basic2k/LICENSE)
; twpre.asm -- 2K BASIC: before a file is written (SAVE, MON's S), as the real ones are seen to do it:
;   MZ-1Z001: 0.32 s, STOP, 0.6 s, REC + PLAY, "WRITING name", 8.3 s; after the signal 8.3 s, then STOP
;   SB-5520:  0.02 s, STOP, 1.2 s, REC + PLAY, "WRITING name", 8.6 s; after the signal 8.0 s
TWPRE:	LD	HL,TDL0
	CALL	TDLY
	CALL	TWPR0
	CALL	TREC
	LD	DE,MWRITE
	CALL	TMSGU
	LD	HL,TDLA
	JP	TDLY
	IF	MZ80B
TDL0	EQU	2		; (tens of ms: tdly.asm)
TDLS	EQU	120
TDLA	EQU	860
TDLB	EQU	800
	ELSE
TDL0	EQU	32
TDLS	EQU	60
TDLA	EQU	830
TDLB	EQU	830
	ENDIF
