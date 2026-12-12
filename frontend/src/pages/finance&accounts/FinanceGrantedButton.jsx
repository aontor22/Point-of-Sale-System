import { Button } from "@/components/ui/button";
export default function FinanceGrantedButton({ grant, can, onClick, ...props }) {
  if (grant && !can(grant)) return null;
  return <Button {...props} onClick={event => { if (!grant || can(grant)) onClick?.(event); }} />;
}
