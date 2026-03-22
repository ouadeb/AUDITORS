def calculate_is(profit):
    # Taux d'imposition sur les sociétés pour le Burkina Faso
    taux_is = 0.27  # 27%
    special_contribution = 0.02  # 2% spécial contribution

    # Calcul de l'Impôt sur les Sociétés
    impots = profit * taux_is
    special_impot = profit * special_contribution

    total_impot = impots + special_impot
    return total_impot

# Exemple d'utilisation
if __name__ == '__main__':
    profit = 1000000  # exemple de profit
    print(f'L''impôt total sur les sociétés est: {calculate_is(profit)}')