/** Rooms for the timetable: list, add, rename, and take out of use. */
import { useState, useEffect, useCallback } from "react";
import { DoorOpen, Plus, Pencil } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import { listRooms, addRoom, editRoom, type Room, type RoomKind } from "../lib/api/timetable";
import { errorMessage } from "../lib/api/client";
import { DataLoader } from "./LoadingScreen";

export const ROOM_KINDS: Record<RoomKind, string> = {
  classroom: "Classroom", lab: "Science lab", computer: "Computer lab", library: "Library", hall: "Hall", ground: "Ground",
};

const blank = { id: "", code: "", name: "", kind: "classroom" as RoomKind, capacity: "" };

export function RoomsPanel({ onChange }: { onChange?: () => void }) {
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [form, setForm] = useState<typeof blank | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listRooms().then(setRooms).catch((e) => { setRooms([]); toast.error(errorMessage(e, "Failed to load rooms")); });
  }, []);
  useEffect(load, [load]);

  const save = async () => {
    if (!form) return;
    const capacity = form.capacity.trim() ? parseInt(form.capacity, 10) : null;
    if (capacity !== null && !(capacity >= 1)) { toast.error("Seats must be a number"); return; }
    setBusy(true);
    try {
      if (form.id) await editRoom(form.id, { name: form.name.trim(), kind: form.kind, capacity });
      else await addRoom({ code: form.code.trim(), name: form.name.trim(), kind: form.kind, capacity });
      toast.success(form.id ? "Room updated" : "Room added");
      setForm(null);
      load();
      onChange?.();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't save the room"));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (r: Room) => {
    try {
      await editRoom(r.id, { active: !r.active });
      toast.success(r.active ? `${r.code} is out of use` : `${r.code} is back in use`);
      load();
      onChange?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (!rooms) return <DataLoader />;
  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold text-gray-900">Rooms</h3>
            <p className="text-sm text-gray-500 mt-1">A room out of use can't be given to new periods. Periods already in it stay.</p>
          </div>
          <Button onClick={() => setForm({ ...blank })} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Plus className="w-4 h-4" />Add Room</Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Room</TableHead>
              <TableHead className="font-semibold text-gray-900">Kind</TableHead>
              <TableHead className="font-semibold text-gray-900">Seats</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rooms.map((r) => (
              <TableRow key={r.id} className="border-b border-gray-50">
                <TableCell className="py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center"><DoorOpen className="w-5 h-5 text-blue-600" /></div>
                    <div><div className="font-medium text-gray-900">{r.name}</div><div className="text-xs font-mono text-gray-500">{r.code}</div></div>
                  </div>
                </TableCell>
                <TableCell className="text-gray-700">{ROOM_KINDS[r.kind] || r.kind}</TableCell>
                <TableCell className="text-gray-700">{r.capacity ?? "-"}</TableCell>
                <TableCell><Badge className={`border font-medium ${r.active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{r.active ? "In use" : "Out of use"}</Badge></TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setForm({ id: r.id, code: r.code, name: r.name, kind: r.kind, capacity: r.capacity ? String(r.capacity) : "" })} className="h-8 px-2 hover:text-primary"><Pencil className="w-4 h-4" /></Button>
                    <Button size="sm" variant="outline" onClick={() => toggle(r)} className="border-gray-200 hover:border-primary hover:text-primary">{r.active ? "Out of Use" : "Back in Use"}</Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!rooms.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No rooms yet. Add the school's rooms and labs to give periods a room.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{form?.id ? `Edit ${form.code}` : "Add a room"}</DialogTitle>
            <DialogDescription>The short code shows on the timetable, for example 7B or LAB-1.</DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4 mt-2">
              {!form.id && <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Code</Label><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.slice(0, 20) })} className="h-11 border-gray-200 font-mono" /></div>}
              <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value.slice(0, 80) })} className="h-11 border-gray-200" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Kind</Label>
                  <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as RoomKind })}>
                    <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                    <SelectContent>{(Object.keys(ROOM_KINDS) as RoomKind[]).map((k) => <SelectItem key={k} value={k}>{ROOM_KINDS[k]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label className="text-sm font-medium text-gray-700">Seats</Label><Input value={form.capacity} inputMode="numeric" onChange={(e) => setForm({ ...form, capacity: e.target.value.replace(/\D/g, "").slice(0, 4) })} className="h-11 border-gray-200 font-mono" /></div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setForm(null)}>Cancel</Button>
                <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || !form.name.trim() || (!form.id && !form.code.trim())} onClick={save}>Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
