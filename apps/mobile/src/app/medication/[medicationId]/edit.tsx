import { router, useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { MedicationForm } from '@/features/medications/medication-form';
import { useMedication, useUpdateMedication } from '@/features/medications/medications-api';

export default function EditMedicationScreen() {
  const { medicationId } = useLocalSearchParams<{ medicationId: string }>();
  const { data: medication } = useMedication(medicationId);
  const updateMedication = useUpdateMedication(medicationId);

  if (!medication) {
    return (
      <Screen underHeader>
        <EmptyState art="doseLog" title="Medication not found" body="It may have been archived." />
      </Screen>
    );
  }

  return (
    <MedicationForm
      initial={medication}
      submitLabel="Save changes"
      onSubmit={async (values) => {
        await updateMedication.mutateAsync(values);
        router.back();
      }}
    />
  );
}
