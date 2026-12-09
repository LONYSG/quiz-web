#!/usr/bin/env python3
"""집 안 PC 깨우기 신호(매직 패킷) 보내기 — 서버 PC 에서 돌린다 (2026-12-09 · 데스크탑 원격 부팅).
쓰는 법: wake.py 74:56:3c:ca:6c:7e [192.168.0.255]   (물리적 주소 · 방송 주소)
신호는 같은 공유기 안에서만 닿는다. 세 번 보낸다(포트 9 · 7)."""
import socket
import sys
import time

mac = bytes.fromhex(sys.argv[1].replace(":", "").replace("-", ""))
assert len(mac) == 6, "물리적 주소는 여섯 쌍"
bcast = sys.argv[2] if len(sys.argv) > 2 else "192.168.0.255"
packet = b"\xff" * 6 + mac * 16
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
for _ in range(3):
    for port in (9, 7):
        s.sendto(packet, (bcast, port))
        s.sendto(packet, ("255.255.255.255", port))
    time.sleep(0.3)
print("보냄:", sys.argv[1], "→", bcast)
