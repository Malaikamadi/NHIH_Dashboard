#!/usr/bin/env python3
"""Run as nhih. Default is read-only preview; --send requires explicit initialization."""
import argparse
import base64
import datetime as dt
import fcntl
import json
import os
from email.message import EmailMessage
from email.headerregistry import Address
from html import escape
from importlib.machinery import SourceFileLoader
from pathlib import Path

weekly = SourceFileLoader("weekly", str(Path(__file__).with_name("team-notifications.py"))).load_module()
query = weekly.query
OPEN = """SELECT t.id AS task_id,m.id AS member_id,m.name,n.email,n.enabled,
 t.title,t.description,COALESCE(assigner.name,NULLIF(t.assigned_by,''),'Operations Management') AS assigned_by,t.priority,t.progress,
 CASE WHEN t.due_date < now() THEN 'overdue' ELSE t.status END AS status,
 to_char(t.due_date AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI') AS due
 FROM tasks t JOIN members m ON t.assigned_to::jsonb ? m.id
 LEFT JOIN members assigner ON assigner.id=t.assigned_by
 LEFT JOIN member_notifications n ON n.member_id=m.id AND n.member_name=m.name
 WHERE t.status IN ('not_started','in_progress','under_review','overdue')"""
DDL = """CREATE TABLE IF NOT EXISTS task_reminder_cycles(
 task_id text NOT NULL, member_id text NOT NULL, generation bigint GENERATED ALWAYS AS IDENTITY,
 active boolean NOT NULL DEFAULT true, next_at timestamptz NOT NULL DEFAULT now(),
 sequence integer NOT NULL DEFAULT 0, PRIMARY KEY(task_id,member_id));
 CREATE TABLE IF NOT EXISTS task_reminder_history(
 generation bigint NOT NULL, sequence integer NOT NULL, task_id text NOT NULL, member_id text NOT NULL,
 status text NOT NULL CHECK(status IN ('sending','submitted','uncertain')),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(generation,sequence));
 CREATE TABLE IF NOT EXISTS task_reminder_config(key text PRIMARY KEY);"""

def service():
    from google.oauth2.credentials import Credentials
    from google.auth.transport.requests import Request
    from googleapiclient.discovery import build
    creds = Credentials.from_authorized_user_file(weekly.TOKEN, ["https://www.googleapis.com/auth/gmail.send"])
    creds.refresh(Request())
    return build("gmail","v1",credentials=creds,cache_discovery=False)

def deliver(gmail,row,recipient,sequence,test=False,group=None):
    rows = group or [row]
    assignment = sequence == 0
    heading = ("Task assigned: "+row["title"]) if assignment else "Pending tasks requiring attention"
    heading = " ".join(heading.split())
    intro = "You have been assigned the following task." if assignment else "Please review the following outstanding tasks and update your progress."
    url = "https://nhih-ops.tailecbac3.ts.net/"
    msg = EmailMessage()
    msg["From"] = Address("NHIH Operations Management",addr_spec=weekly.SENDER)
    msg["To"] = Address(addr_spec=recipient)
    msg["Subject"] = ("[TEST] " if test else "") + "NHIH - " + heading
    plain = ["Dear "+row["name"]+",","",intro,""]
    html = ['<html><body style="margin:0;background:#f2f5f3;font-family:Arial,sans-serif;color:#24342e"><table role="presentation" width="100%" cellspacing="0" cellpadding="12"><tr><td align="center"><table role="presentation" width="100%" style="max-width:600px;background:#ffffff" cellspacing="0" cellpadding="20"><tr><td style="background:#10483e;color:#ffffff"><div style="font-size:11px;color:#cce1d9">MINISTRY OF HEALTH · SIERRA LEONE</div><h2 style="margin:10px 0">National Health Information Hub</h2><div>Operations Management | Task Notification</div></td></tr><tr><td>',f'<div style="font-size:12px;color:#526b60">{"NEW ASSIGNMENT" if assignment else "TASK REMINDER"}</div><h2 style="color:#10483e">{"Task Assignment Notice" if assignment else "Outstanding Task Reminder"}</h2>',f"<p>Dear {escape(row['name'])},</p>",f"<p>{intro}</p>"]
    for task in rows:
        fields = [("Task",task["title"]),("Description",task["description"]),("Assigned by",task["assigned_by"]),
                  ("Priority",task["priority"].capitalize()),("Deadline",(task["due"]+" GMT") if task["due"] else "Not specified"),
                  ("Status",task["status"].replace("_"," ").capitalize()),("Progress",str(task["progress"])+"%")]
        fields = [(k,str(v)) for k,v in fields if v is not None and str(v).strip()]
        plain.extend([k+": "+v for k,v in fields]+[""])
        priority_color = {"critical":"#a12222","high":"#925000","medium":"#365c78","low":"#42634e"}.get(task["priority"],"#42634e")
        progress = max(0,min(100,int(task["progress"])))
        html.append('<table role="presentation" width="100%" cellspacing="0" cellpadding="10" style="background:#f4f7f5;border:1px solid #dce5df;margin:16px 0"><tr><td colspan="2"><div style="font-size:11px;color:#526b60">ASSIGNED TASK</div><h3 style="margin:8px 0;color:#10483e">'+escape(task["title"])+'</h3></td></tr>')
        for k,v in fields:
            if k in ("Task","Progress"): continue
            if k == "Deadline" and task["due"]:
                try: v = dt.datetime.strptime(task["due"],"%Y-%m-%d %H:%M").strftime("%d %b %Y, %I:%M %p GMT")
                except ValueError: pass
            color = priority_color if k == "Priority" else "#24342e"
            html.append(f'<tr><td style="border-top:1px solid #dce5df;color:#526b60;font-size:13px;width:32%">{escape(k)}</td><td style="border-top:1px solid #dce5df;color:{color};font-size:14px;font-weight:600">{escape(v)}</td></tr>')
        html.append(f'<tr><td colspan="2" style="border-top:1px solid #dce5df">Completion progress: <b>{progress}%</b><div style="background:#dce5df;height:8px;margin-top:8px"><div style="background:#10483e;width:{progress}%;height:8px"></div></div></td></tr></table>')
    plain.extend(["Operations Dashboard: "+url,"","Kind regards,","Operations Management","National Health Information Hub","Ministry of Health, Sierra Leone"])
    html.extend(['<p>Please update your progress through the Operations Dashboard.</p>',f'<p><a href="{url}" style="display:block;text-align:center;background:#10483e;color:#ffffff;padding:14px;text-decoration:none;font-weight:bold">View Operations Dashboard</a></p>','<div style="border-top:1px solid #dce5df;margin-top:24px;padding-top:16px;line-height:1.6">Kind regards,<br><b>Operations Management</b><br><span style="color:#10483e">National Health Information Hub</span><br>Directorate of Policy, Planning and Information<br>Ministry of Health, Sierra Leone</div></td></tr><tr><td align="center" style="background:#f2f5f3;color:#526b60;font-size:11px">NHIH · Automated Operational Notification</td></tr></table></td></tr></table></body></html>'])
    msg.set_content("\n".join(plain))
    msg.add_alternative("".join(html),subtype="html")
    gmail.users().messages().send(userId="me",body={"raw":base64.urlsafe_b64encode(msg.as_bytes()).decode()}).execute(num_retries=0)

def main():
    p=argparse.ArgumentParser()
    modes=p.add_mutually_exclusive_group()
    modes.add_argument("--initialize",action="store_true")
    modes.add_argument("--send",action="store_true")
    modes.add_argument("--test-to")
    a=p.parse_args()
    if a.test_to:
        row=dict(name="Test recipient",title="Illustrative assignment (test only)",description="Verify notification delivery.",assigned_by="Operations Manager",priority="high",due="2026-12-04 16:00",status="in_progress",progress=45)
        gmail=service()
        for seq in (0,1): deliver(gmail,row,a.test_to,seq,True)
        print("Two synthetic test messages submitted")
        return
    if not a.initialize and not a.send:
        print(query("SELECT json_build_object('open_assignments',count(*),'eligible',count(*) FILTER (WHERE enabled AND email <> '')) FROM ("+OPEN+") x;"))
        return
    with open("/var/lib/nhih-monitor/task-reminders.lock","a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if a.initialize:
            query("SELECT 1 FROM task_reminder_cycles LIMIT 0;")
            query("SELECT 1 FROM task_reminder_history LIMIT 0;")
            query("SELECT 1 FROM task_reminder_config LIMIT 0;")
            query("""BEGIN;
            INSERT INTO task_reminder_cycles(task_id,member_id,sequence,next_at)
            SELECT task_id,member_id,1,now()+interval '6 hours' FROM ("""+OPEN+""") x
            WHERE NOT EXISTS(SELECT 1 FROM task_reminder_config WHERE key='initialized')
            ON CONFLICT DO NOTHING;
            INSERT INTO task_reminder_config VALUES('initialized') ON CONFLICT DO NOTHING;
            COMMIT;""")
            print("Initialized; existing open assignments begin with reminders after six hours")
            return
        if query("SELECT key FROM task_reminder_config WHERE key='initialized';") != "initialized":
            raise SystemExit("Initialize explicitly first")
        query("""BEGIN;
        CREATE TEMP TABLE current_assignments ON COMMIT DROP AS """+OPEN+""";
        UPDATE task_reminder_cycles c SET active=false WHERE active AND NOT EXISTS
          (SELECT 1 FROM current_assignments x WHERE x.task_id=c.task_id AND x.member_id=c.member_id);
        DELETE FROM task_reminder_cycles c WHERE NOT active AND EXISTS
          (SELECT 1 FROM current_assignments x WHERE x.task_id=c.task_id AND x.member_id=c.member_id);
        INSERT INTO task_reminder_cycles(task_id,member_id)
          SELECT task_id,member_id FROM current_assignments ON CONFLICT DO NOTHING;
        COMMIT;""")
        rows=json.loads(query("""SELECT COALESCE(json_agg(row_to_json(x)),'[]'::json) FROM (
          SELECT a.*,c.generation,c.sequence FROM ("""+OPEN+""") a JOIN task_reminder_cycles c USING(task_id,member_id)
          WHERE c.active AND NOT c.paused AND c.next_at<=now() AND a.enabled AND a.email<>'' ORDER BY c.next_at LIMIT 100) x;"""))
        if not rows: return
        gmail=service()
        failures=0
        groups = {}
        for row in rows:
            params={k:row[k] for k in ("generation","sequence","task_id","member_id")}
            # Recheck assignment and recipient immediately before claiming; no automatic retry of ambiguous sends.
            params["email"]=row["email"]
            claimed=query("""WITH claim AS (
              INSERT INTO task_reminder_history(generation,sequence,task_id,member_id,status)
              SELECT c.generation,c.sequence,c.task_id,c.member_id,'sending' FROM task_reminder_cycles c
              JOIN ("""+OPEN+""") a USING(task_id,member_id)
              WHERE c.generation=:'generation' AND c.sequence=:'sequence' AND c.active AND NOT c.paused AND c.next_at<=now()
              AND a.enabled AND a.email=:'email' ON CONFLICT DO NOTHING RETURNING generation
            ) UPDATE task_reminder_cycles c SET sequence=c.sequence+1,next_at=now()+interval '6 hours',manual_requested_at=NULL
              FROM claim WHERE c.generation=claim.generation RETURNING c.generation;""",params)
            if not claimed: continue
            key = (row["member_id"],row["email"],row["generation"] if row["sequence"] == 0 else None)
            groups.setdefault(key,[]).append((row,params))
        for entries in groups.values():
            row=entries[0][0]
            try:
                deliver(gmail,row,row["email"],row["sequence"],group=[item[0] for item in entries])
                status="submitted"
            except Exception:
                status="uncertain"
                failures+=1
            for _,params in entries:
                query("UPDATE task_reminder_history SET status=:'status',updated_at=now() WHERE generation=:'generation' AND sequence=:'sequence';",dict(params,status=status))
        if failures: raise SystemExit(1)

if __name__=="__main__": main()
