import { router, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useActiveHousehold } from '@/features/households/active-household';
import { MedicationForm } from '@/features/medications/medication-form';
import { useCreateMedication } from '@/features/medications/medications-api';

export default function NewMedicationScreen() {
  const { petId } = useLocalSearchParams<{ petId: string }>();
  const { isOwner } = useActiveHousehold();
  const createMedication = useCreateMedication(petId);

  if (!isOwner) {
    return (
      <Screen underHeader>
        <EmptyState
          art="doseLog"
          title="Only the owner can add medications"
          body="Ask the household owner to add it. You can still log doses for every pet."
        />
      </Screen>
    );
  }

  return (
    <MedicationForm
      submitLabel="Save and set times"
      onSubmit={async (values) => {
        const medication = await createMedication.mutateAsync({
          name: values.name,
          strength: values.strength ?? undefined,
          form: values.form ?? undefined,
          instructions: values.instructions,
          notes: values.notes ?? undefined,
          startDate: values.startDate,
          endDate: values.endDate ?? undefined,
        });
        // Straight on to reminder times: a medication without a schedule never reminds anyone.
        router.dismiss();
        router.push({
          pathname: '/medication/[medicationId]',
          params: { medicationId: medication.id },
        });
        router.push({ pathname: '/schedule/new', params: { medicationId: medication.id } });
      }}
    />
  );
}
