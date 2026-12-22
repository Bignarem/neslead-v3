import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/client/components/ui/button";
import { Field, FieldLabel } from "@/client/components/ui/field";
import { Input } from "@/client/components/ui/input";
import { createLead } from "@/serverFunctions/leads";
import { getLeadsErrorMessage } from "@/client/features/leads/mensajes";

export function NuevoLeadForm({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const id = useId();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const crear = useMutation({
    mutationFn: () =>
      createLead({
        data: {
          projectId,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
          email: email.trim() || undefined,
          source: "manual",
        },
      }),
    onSuccess: () => {
      setName("");
      setPhone("");
      setEmail("");
      void queryClient.invalidateQueries({ queryKey: ["leads", projectId] });
    },
    onError: (error) => toast.error(getLeadsErrorMessage(error)),
  });

  const canSubmit = Boolean(name.trim() || phone.trim() || email.trim());

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSubmit) return;
        crear.mutate();
      }}
    >
      <Field className="sm:w-56">
        <FieldLabel htmlFor={`${id}-nombre`}>Nombre</FieldLabel>
        <Input
          id={`${id}-nombre`}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field className="sm:w-56">
        <FieldLabel htmlFor={`${id}-telefono`}>Teléfono</FieldLabel>
        <Input
          id={`${id}-telefono`}
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </Field>
      <Field className="sm:w-56">
        <FieldLabel htmlFor={`${id}-correo`}>Correo</FieldLabel>
        <Input
          id={`${id}-correo`}
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <Button type="submit" pending={crear.isPending} disabled={!canSubmit}>
        Añadir lead
      </Button>
    </form>
  );
}
