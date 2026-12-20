import { router } from 'expo-router';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useActiveHousehold } from '@/features/households/active-household';
import { PetForm } from '@/features/pets/pet-form';
import { useCreatePet, usePets } from '@/features/pets/pets-api';

export default function NewPetScreen() {
  const { household, isOwner } = useActiveHousehold();
  const createPet = useCreatePet(household?.id ?? '');
  const pets = usePets(household?.id);
  // First run (M20): the first pet leads straight on to its first medication.
  const firstPet = pets.data?.length === 0;

  if (!household || !isOwner) {
    return (
      <Screen underHeader>
        <EmptyState
          art="petTrio"
          title="Only the owner can add pets"
          body="Ask the household owner to add this pet. You can still log doses for every pet."
        />
      </Screen>
    );
  }

  return (
    <PetForm
      submitLabel="Add pet"
      onSubmit={async (values) => {
        const pet = await createPet.mutateAsync({
          name: values.name,
          species: values.species,
          birthDate: values.birthDate ?? undefined,
          notes: values.notes ?? undefined,
        });
        router.dismiss();
        router.push({ pathname: '/pet/[petId]', params: { petId: pet.id } });
        if (firstPet) router.push({ pathname: '/medication/new', params: { petId: pet.id } });
      }}
    />
  );
}
