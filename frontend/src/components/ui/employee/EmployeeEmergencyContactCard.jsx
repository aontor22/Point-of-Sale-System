"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ChevronUpCircle, Info, Phone } from "lucide-react";
import { Req } from "./Req";

export default function EmployeeEmergencyContactCard({ form = {}, update = () => {} }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const toggle = () => setCollapsed((v) => !v);

  return (
    <div className="rounded-md border bg-white">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="text-sm flex font-semibold text-blue-800 items-center gap-1.5">
          <Info size={16} />
          Emergency Contact
        </p>
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={toggle}>
          <ChevronUpCircle className={`h-4 w-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
        </Button>
      </div>
      <Separator />

      {!collapsed && (
        <div className="space-y-4 p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="emgName"><Req>Contact Name</Req></Label>
              <Input id="emgName" value={form.emergencyContactName || ""} onChange={(e) => update("emergencyContactName", e.target.value)} placeholder="Enter emergency contact" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emgRelation"><Req>Relationship</Req></Label>
              <Input id="emgRelation" value={form.emergencyRelationship || ""} onChange={(e) => update("emergencyRelationship", e.target.value)} placeholder="Spouse, Parent, Friend" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emgPhone"><Req>Emergency Phone Number</Req></Label>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" />
              <Input id="emgPhone" value={form.emergencyPhone || ""} onChange={(e) => update("emergencyPhone", e.target.value)} placeholder="+880 17XXXXXXXX" type="tel" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
