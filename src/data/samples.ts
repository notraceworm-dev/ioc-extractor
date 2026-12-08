/**
 * Fictional sample threat report used by "Load sample". Organisations and
 * addresses are invented (Contoso, example.* domains, documentation ranges);
 * hashes are random hex, not real malware hashes.
 */
export const SAMPLE_REPORT = String.raw`CONFIDENTIAL // IR-2026-0142 // TLP:AMBER
Contoso Financial Services - Cyber Threat Intelligence
Incident: phishing to ransomware in the Contoso Retail business unit
Prepared: 2026-12-04 by the Contoso CSIRT (fictional report)

1. EXECUTIVE SUMMARY
A finance user received a credential-phishing email on 2026-12-01. The lure
linked to a look-alike Microsoft sign-in page and, after the mailbox was
compromised, the actor used the account to push a signed installer to three
hosts. Encryption followed within four hours. Contoso contained the incident
by isolating the affected VLAN and blocking the indicators below.

2. DELIVERY
Sender:      accounts-payable@example.org
Recipient:   m.santos@example.net
Subject:     "Invoice 2026-0142 overdue - action required"
The email body linked to:
hxxps://login-microsoftonline[.]example[.]net/common/oauth2/authorize?client_id=contoso-retail

A second lure hosted the payload:
hxxp://cdn-update[.]example[.]org/packages/Invoice_2026[.]iso

3. COMMAND AND CONTROL
Beaconing was observed to 198[.]51[.]100[.]23:8443 every 60 seconds.
Failover infrastructure resolved to 203[.]0[.]113[.]77 and 2001:db8::42.
An internal jump host 10.20.30.15 and the file server 192.168.10.8 also
showed traffic, but those addresses are Contoso-owned.

4. MALWARE
The ISO contained the loader "update.ps1" and the injector ContosoSync.dll.
Key artefacts:
  SHA-256: 9f2c1d7e4b8a6c0d3e5f7a9b1c2d4e6f8a0b1c3d5e7f9a0b2c4d6e8f0a1b3c5d
  MD5:     4a1f9c3e7b2d8065af4c1e9b7d2f6a83
  SHA-1:   c1a2b3d4e5f60718293a4b5c6d7e8f9012345678
The binary abused CVE-2026-21445 in the updater service and dropped
"locker.exe" into C:\ProgramData\ContosoSync\.

5. PERSISTENCE AND IMPACT
Registry key created:
HKLM\Software\Microsoft\Windows\CurrentVersion\Run\ContosoSync
The ransom note (README.md) demanded payment to
1ContosoRansom7xQ2mZ9vK4pL8nT3wYb and was copied to every share.
A second wallet was prepared: bc1qpzry9x8gf2tvdw0s3jn54khce6mua7lqpzry9x
The note also referenced the staging URL:
hxxps://payments[.]example[.]com/session/verify?token=8f2c

6. ATT&CK MAPPING
  T1566.001  Spearphishing attachment
  T1204.002  User execution: malicious file
  T1059.001  PowerShell
  T1486      Data encrypted for impact

7. BENIGN AND NOISE (do not block)
Microsoft update traffic to microsoft.com was normal. Agent version v4.2.1,
build 10.0.19045, reported at 12:30:45. Session GUID
b6f4f0a2-3c1d-4e5f-9a7b-8c2d1e0f9a3b is a Contoso telemetry id. A stale note
references 1.2.3.4.5 and the attachment invoice.pdf, both benign.

8. RECOMMENDATIONS
Reset credentials, enforce MFA, block the network indicators, hunt for the
hashes above, and patch CVE-2026-21445 on all updater hosts.

9. TIMELINE
2026-12-01 09:02  Phishing email delivered to the finance shared mailbox.
2026-12-01 09:14  Recipient authenticated to the look-alike portal.
2026-12-01 10:41  Mailbox rule created; installer pushed to three hosts.
2026-12-01 11:05  First beacon to the command-and-control server.
2026-12-01 13:22  Encryption started on the file server share.
2026-12-01 13:48  SOC detected the alert and isolated the VLAN.
2026-12-02 08:30  Credentials reset; all listed indicators blocked.

10. HANDLING NOTES
This report is fictional and contains no real victim data. Blocking was
applied at the perimeter and in the endpoint policy. The CSIRT keeps the
hashes for 90 days and will re-run this hunt after the next patch cycle.
`;
