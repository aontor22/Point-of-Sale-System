"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ChevronUpCircle, Info } from "lucide-react";
import { Req } from "./Req";

export default function EmployeeJobInfoCard({
  form = {},
  update = () => {},
  departments = [],
  positions = [],
  shifts = [],
}) {
  const [collapsed, setCollapsed] = React.useState(false);
  const toggle = () => setCollapsed((v) => !v);

  return (
    <div className="rounded-md border bg-white">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="text-sm flex font-semibold text-blue-800 items-center gap-1.5">
          <Info size={16} />
          Job Information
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
              <Label htmlFor="department"><Req>Department</Req></Label>
              <Select value={form.departmentId || "none"} onValueChange={(value) => update("departmentId", value)}>
                <SelectTrigger id="department" className="h-10 w-full">
                  <SelectValue placeholder="Select department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Department</SelectItem>
                  {departments.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="position"><Req>Position / Job Title</Req></Label>
              <Select value={form.positionId || "none"} onValueChange={(value) => update("positionId", value)}>
                <SelectTrigger id="position" className="h-10 w-full">
                  <SelectValue placeholder="Select position" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Position</SelectItem>
                  {positions.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="employee-shift">Assigned Shift</Label>
            <Select value={form.shiftId || "none"} onValueChange={(value) => update("shiftId", value)}>
              <SelectTrigger id="employee-shift" className="h-10 w-full">
                <SelectValue placeholder="Select shift" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Shift Assigned</SelectItem>
                {shifts.map((shift) => (
                  <SelectItem key={shift.id} value={shift.id}>
                    {shift.name} ({shift.startTime} – {shift.endTime})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {shifts.length ? "Optional. The assigned shift determines attendance hours." : "No active shifts available. You can assign a shift later."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="salary"><Req>Monthly Salary</Req></Label>
              <Input id="salary" type="number" value={form.monthlySalary || ""} onChange={(e) => update("monthlySalary", e.target.value)} placeholder="0.00" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="employmentType"><Req>Employment Type</Req></Label>
              <Select value={form.employmentType || "FULL_TIME"} onValueChange={(value) => update("employmentType", value)}>
                <SelectTrigger id="employmentType" className="h-10 w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FULL_TIME">Full Time</SelectItem>
                  <SelectItem value="PART_TIME">Part Time</SelectItem>
                  <SelectItem value="CONTRACT">Contract</SelectItem>
                  <SelectItem value="INTERN">Intern</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
